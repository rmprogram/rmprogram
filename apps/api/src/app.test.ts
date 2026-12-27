import { schema } from '@vizora/db'
import { feedSchema, imageDetailSchema, type ApiErrorBody } from '@vizora/shared'
import { afterAll, beforeAll, expect, test } from 'vitest'
import { toCards } from './services/cards.ts'
import { createTestApp, insertImages, insertUser } from './testing.ts'

let t: Awaited<ReturnType<typeof createTestApp>>
let ids: string[]
beforeAll(async () => {
  t = await createTestApp()
  ids = await insertImages(t.db, [
    { title: 'Uno', categoryId: 'unas' }, { title: 'Dos', categoryId: 'autos' }, { title: 'Oculta', categoryId: 'autos', status: 'hidden' },
  ])
})
afterAll(() => t.close())

test('las tarjetas conservan el orden pedido y omiten las ocultas', async () => {
  const cards = await toCards(t.db, t.storage, [ids[1]!, ids[2]!, 'no-existe', ids[0]!], null)
  expect(cards.map((c) => c.title)).toEqual(['Dos', 'Uno'])
  expect(cards[0]!.src.w640).toBe(`/files/w640/${ids[1]}.webp`)
})

test('una tarjeta aparece guardada solo para quien la guardó', async () => {
  const user = await insertUser(t.db)
  await t.db.insert(schema.favorites).values({ userId: user.id, imageId: ids[0]! })
  expect((await toCards(t.db, t.storage, [ids[0]!], user.id))[0]!.saved).toBe(true)
  expect((await toCards(t.db, t.storage, [ids[0]!], null))[0]!.saved).toBe(false)
})

test('el inicio y el detalle cumplen su contrato', async () => {
  const v = t.visitor()
  const feed = feedSchema.parse(await (await v.post('/feed', {})).json())
  expect(feed.items).toHaveLength(2)
  imageDetailSchema.parse(await (await v.get(`/images/${ids[0]}`)).json())
})

test('una oculta y una inexistente responden 404 con mensaje', async () => {
  for (const id of [ids[2], 'nada']) {
    const r = await t.visitor().get(`/images/${id}`)
    expect(r.status).toBe(404)
    expect((await r.json() as ApiErrorBody).error.message).toBe('Esta imagen ya no está disponible.')
  }
})

test('el visitante se conserva entre peticiones', async () => {
  const v = t.visitor()
  await v.get('/me')
  const first = v.viewerId()
  await v.get('/me')
  expect(first).toBeTruthy()
  expect(v.viewerId()).toBe(first)
})

test('datos mal formados dan 400 y rutas inexistentes 404, en español', async () => {
  const v = t.visitor()
  expect((await v.post('/feed', { limit: 'x' })).status).toBe(400)
  expect((await v.app.request('/api/feed', { method: 'POST', body: '{', headers: { 'content-type': 'application/json' } })).status).toBe(400)
  const missing = await v.get('/nada')
  expect(missing.status).toBe(404)
  expect((await missing.json() as ApiErrorBody).error.code).toBe('no-existe')
})
