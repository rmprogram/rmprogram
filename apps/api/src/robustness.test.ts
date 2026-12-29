import { schema } from '@vizora/db'
import { VIEWER_HEADER } from '@vizora/shared'
import { count, eq } from 'drizzle-orm'
import { randomUUID } from 'node:crypto'
import { afterAll, afterEach, expect, test, vi } from 'vitest'
import { readEnv } from './env.ts'
import { createTestApp, insertImages, insertUser } from './testing.ts'

const t = await createTestApp({ env: { TRUST_PROXY: 'true' } })
afterAll(() => t.close())
afterEach(() => vi.useRealTimers())

const total = async () => (await t.db.select({ n: count() }).from(schema.viewers))[0]!.n
const popularity = async (id: string) =>
  (await t.db.select({ p: schema.images.popularity }).from(schema.images).where(eq(schema.images.id, id)))[0]!.p
const from = (ip: string) => ({ 'x-forwarded-for': ip })

test('un carácter nulo se rechaza sin error del servidor', async () => {
  const v = t.as(await insertUser(t.db))
  const nul = '\u0000'
  const all = [
    v.get('/images/%00'), v.get('/images/%00/download'), v.put('/favorites/%00'), v.delete('/favorites/%00'),
    v.post('/feed', { category: nul }), v.post('/feed', { exclude: [nul] }), v.post('/impressions', { imageIds: [nul] }),
    v.post('/events', { kind: 'open', imageId: nul }), v.get('/search?q=%00'),
    v.app.request('/i/%00'), v.app.request('/i/%00/vista.jpg'),
  ]
  for (const response of await Promise.all(all)) expect(response.status, response.url).toBeLessThan(500)
})

test('nadie puede pedir imágenes, ni con cuenta', async () => {
  for (const v of [t.visitor(), t.as(await insertUser(t.db)), t.as(await insertUser(t.db, 'owner'))]) {
    expect((await v.post('/creations', { query: 'faro rojo' })).status).toBe(404)
  }
  expect(await t.db.select().from(schema.generationJobs)).toEqual([])
})

test('mirar sin hacer nada no guarda visitantes', async () => {
  const before = await total()
  for (const path of ['/me', '/no-existe', '/categories']) await t.visitor().get(path)
  await t.visitor().post('/feed', {})
  expect(await total()).toBe(before)
})

test('el visitante conserva su identificador y su historial desde la primera acción', async () => {
  const [image] = await insertImages(t.db, [{ title: 'Faro', categoryId: 'autos' }])
  const v = t.visitor()
  await v.get('/me')
  const first = v.viewerId()
  expect((await v.post('/events', { kind: 'open', imageId: image })).status).toBe(204)
  expect((await v.put('/me/topics', { topics: ['autos'] })).status).toBe(200)
  expect(v.viewerId()).toBe(first)
  expect(await (await v.get('/me')).json()).toMatchObject({ viewerId: first, topics: ['autos'] })
})

test('sin sesión, el visitante de una cuenta no se presta', async () => {
  const mine = t.as(await insertUser(t.db))
  await mine.get('/me')
  const response = await t.visitor().get('/me', { [VIEWER_HEADER]: mine.viewerId()! })
  expect(response.headers.get(VIEWER_HEADER)).not.toBe(mine.viewerId())
})

test('desde una misma conexión no se infla la popularidad cambiando de visitante', async () => {
  const [image] = await insertImages(t.db, [{ title: 'Inflada', categoryId: 'autos' }]) as [string]
  const share = (ip: string) => t.visitor()
    .post('/events', { kind: 'share', imageId: image }, { ...from(ip), [VIEWER_HEADER]: randomUUID() })
  await share('203.0.113.7')
  const once = await popularity(image)
  expect(once).toBeGreaterThan(0)
  for (let i = 0; i < 9; i++) await share('203.0.113.7')
  expect(await popularity(image)).toBe(once)
  await share('198.51.100.9')
  expect(await popularity(image)).toBe(2 * once)
})

test('una imagen oculta deja de abrirse también por la dirección del archivo', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  const [image] = await insertImages(t.db, [{ title: 'Reportada', categoryId: 'autos' }]) as [string]
  await t.storage.put(`w640/${image}.webp`, Buffer.from('x'), 'image/webp')
  const { app } = t.visitor()
  const file = () => app.request(`/files/w640/${image}.webp`)
  expect((await file()).status).toBe(200)
  await t.db.update(schema.images).set({ status: 'hidden' }).where(eq(schema.images.id, image))
  vi.setSystemTime(Date.now() + 60_000)
  expect((await file()).status).toBe(404)
})

test('con una dirección https el servidor exige lo mismo que en producción', () => {
  expect(() => readEnv({ PUBLIC_URL: 'https://ejemplo.test' })).toThrow('BETTER_AUTH_SECRET')
  const env = readEnv({ PUBLIC_URL: 'https://ejemplo.test', BETTER_AUTH_SECRET: 'x'.repeat(40) })
  expect(env.NODE_ENV).toBe('production')
  expect(readEnv({}).NODE_ENV).toBe('development')
})

test('las respuestas largas de la API viajan comprimidas', async () => {
  await insertImages(t.db, Array.from({ length: 20 }, (_, i) => ({ title: `Larga ${i}`, categoryId: 'moda' })))
  const response = await t.visitor().post('/feed', {}, { 'accept-encoding': 'gzip' })
  expect(response.headers.get('content-encoding')).toBe('gzip')
})
