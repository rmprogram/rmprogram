import { chooseTopics } from '../../../bot/src/topics.ts'
import { schema } from '@vizora/db'
import type { AdminImages, AdminSummary } from '@vizora/shared'
import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest'
import { createTestApp, insertImages, insertUser } from '../testing.ts'
import { errorOf } from '../testing-auth.ts'

let t: Awaited<ReturnType<typeof createTestApp>>
let owner: ReturnType<typeof t.visitor>
let ids: string[]
beforeAll(async () => {
  t = await createTestApp()
  owner = t.as(await insertUser(t.db, 'owner'))
  ids = await insertImages(t.db, [
    ...Array.from({ length: 6 }, (_, i) => ({ title: `Auto rojo ${i}`, categoryId: 'autos', costUsd: 0.0124 })),
    ...Array.from({ length: 6 }, (_, i) => ({ title: `Vestido ${i}`, categoryId: 'moda' })),
  ])
})
afterAll(() => t.close())
beforeEach(async () => {
  await t.db.delete(schema.settings)
  await t.db.delete(schema.spend)
  await t.db.update(schema.categories).set({ active: true })
})

const summary = async () => await (await owner.get('/admin/summary')).json() as AdminSummary

const ROUTES = [
  ['GET', '/admin/summary'], ['GET', '/admin/stats'], ['GET', '/admin/images'], ['PATCH', '/admin/images/x'], ['GET', '/admin/reports'],
  ['POST', '/admin/reports/x/resolve'], ['POST', '/admin/categories'], ['PATCH', '/admin/categories/autos'],
  ['PUT', '/admin/settings'],
] as const

test('sin sesión 401 y persona normal 403 en todas las rutas del panel', async () => {
  const anonymous = t.visitor()
  const person = t.as(await insertUser(t.db))
  for (const [method, path] of ROUTES) {
    const body = method === 'GET' ? undefined : {}
    expect((await anonymous.send(method, path, body)).status, `${method} ${path}`).toBe(401)
    expect((await person.send(method, path, body)).status, `${method} ${path}`).toBe(403)
  }
})

test('el resumen separa lo apartado de lo confirmado, hoy y en el mes', async () => {
  const [job] = await t.db.insert(schema.generationJobs).values({
    kind: 'search', status: 'waiting_batch', query: 'gatos con sombrero', requested: 2,
    requestedBy: (await insertUser(t.db)).id,
  }).returning()
  await t.db.insert(schema.generationItems).values([
    { jobId: job!.id, categoryId: 'autos', idea: {}, embedding: new Array(1536).fill(0.1), status: 'done' },
    { jobId: job!.id, categoryId: 'autos', idea: {}, embedding: new Array(1536).fill(0.1), status: 'submitted' },
  ])
  const monthStart = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1))
  const isFirstDay = new Date().getUTCDate() === 1
  await t.db.insert(schema.spend).values([
    { kind: 'image', status: 'settled', amountUsd: 0.1, jobId: job!.id },
    { kind: 'image', status: 'reserved', amountUsd: 0.02, jobId: job!.id },
    { kind: 'image', status: 'released', amountUsd: 9 },
    { kind: 'image', status: 'settled', amountUsd: 1, createdAt: monthStart },
  ])
  const data = await summary()
  expect(data.spend.period.settledUsd).toBeCloseTo(1.1)
  expect(data.spend.period.reservedUsd).toBeCloseTo(0.02)
  expect(data.spend.today.settledUsd).toBeCloseTo(isFirstDay ? 1.1 : 0.1)
  expect(data.settings).toEqual({ monthlyLimitUsd: 5, dailyLimitUsd: 0.65, botPaused: false, trial: true })
  expect(data.jobs[0]).toMatchObject({
    kind: 'search', status: 'waiting_batch', query: 'gatos con sombrero', requested: 2, made: 1, error: null,
  })
  expect(data.jobs[0]!.costUsd).toBeCloseTo(0.12)
  expect(JSON.stringify(data)).not.toContain('@prueba.test')
  expect(data.categories.find((c) => c.id === 'autos')).toMatchObject({ name: 'Autos', active: true, published: 6, hidden: 0 })
  expect(data.stopped).toBeNull()
})

test('el error de un trabajo no muestra claves, correos ni parámetros de la base', async () => {
  await t.db.insert(schema.generationJobs).values([
    { kind: 'daily', status: 'failed', error: 'OpenAI: Incorrect API key sk-proj-abc123*** de ana@correo.com' },
    { kind: 'daily', status: 'failed', error: 'Failed query: insert into "user"\nparams: secreto' },
  ])
  const text = JSON.stringify((await summary()).jobs)
  expect(text).not.toMatch(/sk-proj|ana@correo|secreto|insert into/)
  expect(text).toContain('OpenAI: Incorrect API key')
})

test('dice por qué el bot no crea', async () => {
  await owner.put('/admin/settings', { botPaused: true })
  expect((await summary()).stopped).toBe('paused')
  await owner.put('/admin/settings', { botPaused: false, monthlyLimitUsd: 0, dailyLimitUsd: 0 })
  expect((await summary()).stopped).toBe('zero')
  await owner.put('/admin/settings', { monthlyLimitUsd: 5, dailyLimitUsd: 0.65 })
  await t.db.insert(schema.spend).values({ kind: 'image', status: 'settled', amountUsd: 0.645 })
  expect((await summary()).stopped).toBe('day')
  await t.db.insert(schema.spend).values({ kind: 'image', status: 'settled', amountUsd: 4.35 })
  expect((await summary()).stopped).toBe('month')
})

test('durante la prueba el gasto que se muestra es el total, no el del mes', async () => {
  const before = new Date(Date.now() - 40 * 86_400_000)
  await t.db.insert(schema.spend).values({ kind: 'image', status: 'settled', amountUsd: 4.99, createdAt: before })
  const data = await summary()
  expect(data.spend.period.settledUsd).toBeCloseTo(4.99)
  expect(data.stopped).toBe('month')
  await owner.put('/admin/settings', { monthlyLimitUsd: 20 })
  expect((await summary()).spend.period.settledUsd).toBe(0)
})

test('los límites se validan y 0 vale', async () => {
  const bad = [
    { monthlyLimitUsd: -1 }, { monthlyLimitUsd: 501 }, { dailyLimitUsd: -0.1 }, { dailyLimitUsd: 501 },
    { monthlyLimitUsd: 'veinte' }, { dailyLimitUsd: 6 }, { monthlyLimitUsd: 0.5 }, {},
  ]
  for (const body of bad) expect((await owner.put('/admin/settings', body)).status, JSON.stringify(body)).toBe(400)
  expect((await errorOf(await owner.put('/admin/settings', { dailyLimitUsd: 6 }))).message)
    .toBe('El límite del día no puede ser mayor que el del mes.')

  const up = await owner.put('/admin/settings', { monthlyLimitUsd: 20 })
  expect(await up.json()).toEqual({ monthlyLimitUsd: 20, dailyLimitUsd: 0.65, botPaused: false, trial: false })
  const zero = await owner.put('/admin/settings', { monthlyLimitUsd: 0, dailyLimitUsd: 0 })
  expect(await zero.json()).toEqual({ monthlyLimitUsd: 0, dailyLimitUsd: 0, botPaused: false, trial: false })
  expect((await owner.put('/admin/settings', { monthlyLimitUsd: 500, dailyLimitUsd: 500 })).status).toBe(200)
})

test('la cuadrícula filtra, pagina, oculta y vuelve a publicar', async () => {
  const get = async (query = '') => await (await owner.get(`/admin/images${query}`)).json() as AdminImages
  const first = await get('?limit=5')
  expect(first).toMatchObject({ total: 12, nextOffset: 5 })
  expect((await get('?limit=5&offset=10')).nextOffset).toBeNull()
  expect((await get('?category=autos')).total).toBe(6)
  const one = (await get('?category=autos')).items[0]!
  expect(one).toMatchObject({ status: 'published', costUsd: 0.0124, category: { id: 'autos', name: 'Autos' } })
  expect(one.thumb).toContain('w320')

  expect((await owner.patch(`/admin/images/${one.id}`, { status: 'hidden' })).status).toBe(200)
  expect((await get('?status=hidden')).items.map((i) => i.id)).toEqual([one.id])
  expect((await t.visitor().get(`/images/${one.id}`)).status).toBe(404)
  await owner.patch(`/admin/images/${one.id}`, { status: 'published' })
  expect((await get('?status=hidden')).total).toBe(0)

  expect((await owner.patch('/admin/images/nada', { status: 'hidden' })).status).toBe(404)
  expect((await owner.patch(`/admin/images/${one.id}`, { status: 'rejected' })).status).toBe(400)
  await t.db.update(schema.images).set({ status: 'rejected' }).where(eq(schema.images.id, one.id))
  expect((await owner.patch(`/admin/images/${one.id}`, { status: 'published' })).status).toBe(409)
  await t.db.update(schema.images).set({ status: 'published' }).where(eq(schema.images.id, one.id))
  expect((await owner.get('/admin/images?status=otra')).status).toBe(400)
})

test('una imagen por revisar solo la ve el dueño, y al publicarla sale como nueva', async () => {
  const old = new Date(Date.now() - 5 * 86_400_000)
  const [first, second] = await insertImages(t.db, [
    { title: 'Zepelín plateado', categoryId: 'espacio', status: 'review', createdAt: old },
    { title: 'Zepelín dorado', categoryId: 'espacio', status: 'review', createdAt: old },
  ]) as [string, string]
  for (const size of ['w320', 'w1080']) await t.storage.put(`${size}/${first}.webp`, Buffer.from('x'), 'image/webp')
  const visitor = t.visitor()
  const file = (path: string) => visitor.app.request(path)
  const review = async () => await (await owner.get('/admin/images?status=review')).json() as AdminImages

  expect((await summary()).toReview).toBe(2)
  expect((await summary()).categories.find((c) => c.id === 'espacio')).toMatchObject({ published: 0, hidden: 0, review: 2 })
  const image = (await review()).items.find((i) => i.id === first)!
  expect(image.status).toBe('review')

  // En público no existe, ni por la dirección del archivo.
  expect((await visitor.get(`/images/${first}`)).status).toBe(404)
  expect((await (await visitor.get('/search?q=zepelin')).json() as { items: unknown[] }).items).toEqual([])
  expect((await file(`/files/w320/${first}.webp`)).status).toBe(404)
  expect((await file(`/files/w320/${first}.webp?ver=inventada`)).status).toBe(404)
  // El enlace del panel sí la muestra, y nadie más la guarda en el camino.
  for (const path of [image.thumb, image.large]) {
    const seen = await file(path)
    expect(seen.status, path).toBe(200)
    expect(seen.headers.get('cache-control')).toBe('private, no-store')
  }
  // El enlace de una no abre otra.
  await t.storage.put(`w320/${second}.webp`, Buffer.from('x'), 'image/webp')
  expect((await file(image.thumb.replace(first, second))).status).toBe(404)

  await owner.patch(`/admin/images/${first}`, { status: 'published' })
  await owner.patch(`/admin/images/${second}`, { status: 'hidden' })
  const detail = await (await visitor.get(`/images/${first}`)).json() as { createdAt: string }
  expect(Date.now() - Date.parse(detail.createdAt)).toBeLessThan(60_000)
  // Se ve enseguida, sin esperar a que venza la lista de ocultas.
  expect((await file(`/files/w320/${first}.webp`)).headers.get('cache-control')).toContain('public')
  expect((await visitor.get(`/images/${second}`)).status).toBe(404)
  expect((await summary()).toReview).toBe(0)
  expect((await owner.patch(`/admin/images/${first}`, { status: 'review' })).status).toBe(400)
  await t.db.delete(schema.images).where(eq(schema.images.categoryId, 'espacio'))
})

test('volver a publicar una oculta no la pone como nueva', async () => {
  const old = new Date(Date.now() - 5 * 86_400_000)
  const [id] = await insertImages(t.db, [{ title: 'Vieja', categoryId: 'moda', status: 'hidden', createdAt: old }]) as [string]
  await owner.patch(`/admin/images/${id}`, { status: 'published' })
  const [row] = await t.db.select().from(schema.images).where(eq(schema.images.id, id))
  expect(row!.createdAt.getTime()).toBe(old.getTime())
  await t.db.delete(schema.images).where(eq(schema.images.id, id))
})

test('crear categorías: identificador sin tildes, sin repetir y al final', async () => {
  const created = await owner.post('/admin/categories', { name: '  Niñez y Diseño  ' })
  expect(created.status).toBe(201)
  expect(await created.json()).toMatchObject({ id: 'ninez-y-diseno', name: 'Niñez y Diseño', active: true })
  const list = (await summary()).categories
  expect(list.at(-1)!.id).toBe('ninez-y-diseno')
  for (const name of ['ninez y diseño', 'UÑAS']) expect((await owner.post('/admin/categories', { name })).status).toBe(409)
  for (const name of ['', '   ', '🎉', 'x'.repeat(41)]) {
    expect((await owner.post('/admin/categories', { name })).status).toBe(400)
  }
  await t.db.delete(schema.categories).where(eq(schema.categories.id, 'ninez-y-diseno'))
})

test('renombrar y ordenar categorías', async () => {
  const before = (await summary()).categories.map((c) => c.id)
  expect((await owner.patch(`/admin/categories/${before[2]}`, { position: 0 })).status).toBe(200)
  expect((await summary()).categories.map((c) => c.id).slice(0, 3)).toEqual([before[2], before[0], before[1]])
  await owner.patch(`/admin/categories/${before[2]}`, { position: 2 })
  expect((await summary()).categories.map((c) => c.id)).toEqual(before)

  await owner.patch('/admin/categories/autos', { name: 'Carros' })
  expect((await summary()).categories.find((c) => c.id === 'autos')!.name).toBe('Carros')
  expect((await owner.patch('/admin/categories/autos', { name: 'Moda' })).status).toBe(409)
  expect((await owner.patch('/admin/categories/autos', { name: 'CARROS' })).status).toBe(200)
  await owner.patch('/admin/categories/autos', { name: 'Autos' })
  expect((await owner.patch('/admin/categories/nada', { active: false })).status).toBe(404)
  expect((await owner.patch('/admin/categories/autos', {})).status).toBe(400)
})

test('apagar una categoría la quita del inicio, del buscador y del bot, pero no de Favoritos ni borra nada', async () => {
  const user = await insertUser(t.db)
  const person = t.as(user)
  const auto = ids[0]!
  await person.put(`/favorites/${auto}`)
  expect((await owner.patch('/admin/categories/autos', { active: false })).status).toBe(200)

  const feed = await (await t.visitor().post('/feed', { limit: 40 })).json() as { items: { title: string }[] }
  expect(feed.items.length).toBeGreaterThan(0)
  expect(feed.items.filter((i) => i.title.startsWith('Auto'))).toEqual([])
  const search = await (await t.visitor().get('/search?q=auto%20rojo')).json() as { items: unknown[] }
  expect(search.items).toEqual([])
  const chips = await (await t.visitor().get('/categories')).json() as { items: { id: string }[] }
  expect(chips.items.map((c) => c.id)).not.toContain('autos')
  expect((await chooseTopics(t.db, 40)).map((topic) => topic.categoryId)).not.toContain('autos')

  const favorites = await (await person.get('/favorites')).json() as { items: { id: string }[] }
  expect(favorites.items.map((i) => i.id)).toEqual([auto])
  expect((await (await owner.get('/admin/images?category=autos')).json() as AdminImages).total).toBe(6)
})
