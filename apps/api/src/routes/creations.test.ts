import { schema, updateSettings } from '@vizora/db'
import { creationSchema, type ApiErrorBody } from '@vizora/shared'
import { eq } from 'drizzle-orm'
import { afterAll, beforeEach, expect, test } from 'vitest'
import { createTestApp, insertImages, insertUser } from '../testing.ts'

const t = await createTestApp({ env: { TRUST_PROXY: 'true' } })
afterAll(() => t.close())
beforeEach(async () => {
  await t.db.delete(schema.generationJobs)
  await t.db.delete(schema.settings)
})

const jobs = () => t.db.select().from(schema.generationJobs)
const client = async () => t.as(await insertUser(t.db))

test('sin cuenta responde 401', async () => {
  expect((await t.visitor().post('/creations', { query: 'faros' })).status).toBe(401)
  expect((await t.visitor().get('/creations/00000000-0000-0000-0000-000000000000')).status).toBe(401)
})

test('crea un pedido pendiente de 2 imágenes', async () => {
  const c = await client()
  const response = await c.post('/creations', { query: '  faros antiguos ' })
  expect(response.status).toBe(201)
  expect(creationSchema.parse(await response.json())).toMatchObject({ status: 'pending', items: [], message: null })
  expect(await jobs()).toMatchObject([{ kind: 'search', query: 'faros antiguos', requested: 2 }])
})

test('el cuarto pedido del día responde 429, también si llegan juntos', async () => {
  const c = await client()
  await c.get('/me')
  const all = await Promise.all(Array.from({ length: 5 }, (_, i) => c.post('/creations', { query: `faros ${i}` })))
  expect(all.map((r) => r.status).sort()).toEqual([201, 201, 201, 429, 429])
  expect(await jobs()).toHaveLength(3)
  expect((await (await c.post('/creations', { query: 'faros de noche' })).json() as ApiErrorBody).error.message).toContain('3')
  expect((await (await client()).post('/creations', { query: 'faros' })).status).toBe(201)
})

test('un texto no permitido queda rechazado con un mensaje claro', async () => {
  const c = await client()
  const made = creationSchema.parse(await (await c.post('/creations', { query: 'armas' })).json())
  expect(made.status).toBe('rejected')
  expect(made.message).toBe('No podemos crear imágenes de eso. Prueba con otra idea.')
})

test('un texto vacío o enorme da 400', async () => {
  const c = await client()
  for (const query of [' ', 'a'.repeat(500)]) expect((await c.post('/creations', { query })).status).toBe(400)
})

test('en pausa avisa y no anota el pedido', async () => {
  await updateSettings(t.db, { botPaused: true })
  expect((await (await client()).post('/creations', { query: 'faros' })).status).toBe(503)
  expect(await jobs()).toHaveLength(0)
})

test('un pedido terminado devuelve 2 tarjetas, solo a quien lo pidió', async () => {
  const c = await client()
  const { id } = creationSchema.parse(await (await c.post('/creations', { query: 'faros' })).json())
  const [a, b] = await insertImages(t.db, [{ title: 'Faro uno', categoryId: 'arte' }, { title: 'Faro dos', categoryId: 'arte' }])
  const { vectors } = await t.ai.embed(['faro'])
  await t.db.insert(schema.generationItems).values([a!, b!].map((imageId) => ({
    jobId: id, categoryId: 'arte', idea: {}, embedding: vectors[0]!, status: 'done' as const, imageId,
  })))
  await t.db.update(schema.generationJobs).set({ status: 'done' }).where(eq(schema.generationJobs.id, id))
  const done = creationSchema.parse(await (await c.get(`/creations/${id}`)).json())
  expect(done.status).toBe('done')
  expect(done.items.map((i) => i.title).sort()).toEqual(['Faro dos', 'Faro uno'])
  expect((await (await client()).get(`/creations/${id}`)).status).toBe(404)
  expect((await c.get('/creations/nada')).status).toBe(404)
})

test('pedir lo mismo mientras se crea devuelve el pedido que ya está en marcha', async () => {
  const c = await client()
  const ask = async (query: string) => creationSchema.parse(await (await c.post('/creations', { query })).json())
  const first = await ask('Faros antiguos')
  expect((await ask('faros  antiguos')).id).toBe(first.id)
  expect(await jobs()).toHaveLength(1)
})

test('lo que se pagó y no pasó la revisión también gasta el cupo', async () => {
  const c = await client()
  const { vectors } = await t.ai.embed(['faro'])
  for (let i = 0; i < 3; i++) {
    const { id } = creationSchema.parse(await (await c.post('/creations', { query: `faro ${i}` })).json())
    await t.db.insert(schema.generationItems)
      .values({ jobId: id, categoryId: 'arte', idea: {}, embedding: vectors[0]!, status: 'rejected', attempts: 1 })
    await t.db.update(schema.generationJobs).set({ status: 'rejected' }).where(eq(schema.generationJobs.id, id))
  }
  expect((await c.post('/creations', { query: 'otro faro' })).status).toBe(429)
})

test('los pedidos rechazados tienen un máximo por día', async () => {
  const c = await client()
  const statuses: number[] = []
  for (let i = 0; i < 16; i++) statuses.push((await c.post('/creations', { query: 'armas' })).status)
  expect(statuses.filter((s) => s === 201)).toHaveLength(15)
  expect(statuses.at(-1)).toBe(429)
})

test('muchas cuentas desde una misma conexión no acaparan las creaciones', async () => {
  const statuses: number[] = []
  for (let i = 0; i < 4; i++) {
    const c = await client()
    for (let j = 0; j < 2; j++) {
      statuses.push((await c.post('/creations', { query: `faro ${i} ${j}` }, { 'x-forwarded-for': '203.0.113.50' })).status)
    }
  }
  expect(statuses).toEqual([201, 201, 201, 201, 201, 201, 429, 429])
  expect((await (await client()).post('/creations', { query: 'faro' }, { 'x-forwarded-for': '203.0.113.51' })).status).toBe(201)
})
