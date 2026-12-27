import { schema } from '@vizora/db'
import { boardsSchema, favoritesSchema, type Me } from '@vizora/shared'
import { and, eq, sql } from 'drizzle-orm'
import { afterAll, beforeAll, expect, test } from 'vitest'
import { createTestApp, insertImages, insertUser } from '../testing.ts'

let t: Awaited<ReturnType<typeof createTestApp>>
let ids: string[]
let hidden: string
beforeAll(async () => {
  t = await createTestApp()
  ids = await insertImages(t.db, Array.from({ length: 65 }, (_, i) => ({ title: `Imagen ${i}`, categoryId: 'autos' })))
  ;[hidden] = await insertImages(t.db, [{ title: 'Oculta', categoryId: 'autos', status: 'hidden' }]) as [string]
})
afterAll(() => t.close())

const saves = async (imageId: string) =>
  t.db.select().from(schema.events).where(and(eq(schema.events.imageId, imageId), eq(schema.events.kind, 'save')))

test('sin cuenta no se guarda ni se lista', async () => {
  const v = t.visitor()
  expect((await v.put(`/favorites/${ids[0]}`)).status).toBe(401)
  expect((await v.delete(`/favorites/${ids[0]}`)).status).toBe(401)
  expect((await v.get('/favorites')).status).toBe(401)
})

test('guardar dos veces, incluso a la vez, deja un favorito y un solo evento', async () => {
  const user = await insertUser(t.db)
  const client = t.as(user)
  await client.get('/me')
  const all = await Promise.all([1, 2, 3, 4].map(() => client.put(`/favorites/${ids[0]}`)))
  for (const r of all) expect(await r.json()).toEqual({ saved: true })
  expect(await t.db.select().from(schema.favorites).where(eq(schema.favorites.userId, user.id))).toHaveLength(1)
  const events = await saves(ids[0]!)
  expect(events).toHaveLength(1)
  expect(events[0]).toMatchObject({ points: 5, categoryId: 'autos' })

  expect(await (await client.delete(`/favorites/${ids[0]}`)).json()).toEqual({ saved: false })
  expect((await client.delete(`/favorites/${ids[0]}`)).status).toBe(200)
  await client.put(`/favorites/${ids[0]}`)
  expect(await saves(ids[0]!)).toHaveLength(1)
})

test('una oculta o inexistente da 404 sin guardar nada', async () => {
  const client = t.as(await insertUser(t.db))
  for (const id of [hidden, 'no-existe', 'x'.repeat(500)]) expect((await client.put(`/favorites/${id}`)).status).toBe(404)
  expect(await saves(hidden)).toHaveLength(0)
})

test('lista de 30 en 30, de la más nueva a la más antigua y sin ocultas', async () => {
  const user = await insertUser(t.db)
  // Varias con la misma hora exacta, para que el corte de página no salte ninguna.
  await t.db.insert(schema.favorites).values([...ids, hidden].map((imageId, i) => ({
    userId: user.id, imageId,
    createdAt: sql`timestamptz '2026-01-01 00:00:00.000123+00' + ${Math.floor(i / 4)} * interval '1 microsecond'`,
  })))
  const client = t.as(user)
  const seen: string[] = []
  const sizes: number[] = []
  let cursor: string | null = null
  do {
    const page = favoritesSchema.parse(await (await client.get(`/favorites${cursor ? `?cursor=${cursor}` : ''}`)).json())
    sizes.push(page.items.length)
    seen.push(...page.items.map((c) => c.id))
    expect(page.items.every((c) => c.saved)).toBe(true)
    // Quitar la última de la página no debe romper la siguiente.
    if (page.nextCursor) await client.delete(`/favorites/${seen.at(-1)}`)
    cursor = page.nextCursor
  } while (cursor)
  expect(sizes).toEqual([30, 30, 5])
  expect(new Set(seen).size).toBe(65)
  expect(seen).not.toContain(hidden)
  const order = seen.map((id) => Math.floor(ids.indexOf(id) / 4))
  expect(order).toEqual([...order].sort((a, b) => b - a))
})

test('un cursor mal formado da 400', async () => {
  const client = t.as(await insertUser(t.db))
  for (const cursor of ['x', '1_', '99999999999999999999_a', "1_';drop"]) {
    expect((await client.get(`/favorites?cursor=${encodeURIComponent(cursor)}`)).status).toBe(400)
  }
})

test('los temas guardan solo categorías activas, sin repetir', async () => {
  await t.db.update(schema.categories).set({ active: false }).where(eq(schema.categories.id, 'bodas'))
  const v = t.visitor()
  const r = await v.put('/me/topics', { topics: ['moda', 'bodas', 'nada', 'moda', 'autos'] })
  expect(r.status).toBe(200)
  expect((await r.json() as Me).topics).toEqual(['moda', 'autos'])
  expect((await (await v.get('/me')).json() as Me).topics).toEqual(['moda', 'autos'])
  await t.db.update(schema.categories).set({ active: false }).where(eq(schema.categories.id, 'moda'))
  expect((await (await v.get('/me')).json() as Me).topics).toEqual(['autos'])
  expect((await v.put('/me/topics', { topics: 'autos' })).status).toBe(400)
})

test('los tableros juntan lo guardado por tema y se puede abrir uno o buscar dentro', async () => {
  const user = await insertUser(t.db)
  const client = t.as(user)
  const mine = await insertImages(t.db, [
    { title: 'Francés clásico', categoryId: 'unas' }, { title: 'Verde 100%', categoryId: 'unas' },
    { title: 'Lunares', categoryId: 'unas' }, { title: 'Rosa', categoryId: 'unas' },
    { title: 'Abrigo', categoryId: 'moda' }, { title: 'Retirada', categoryId: 'moda', status: 'hidden' },
  ])
  await t.db.insert(schema.favorites).values(mine.map((imageId, i) => ({
    userId: user.id, imageId, createdAt: new Date(Date.UTC(2026, 0, 1 + i)),
  })))
  // De otra persona: no debe aparecer.
  await t.db.insert(schema.favorites).values({ userId: (await insertUser(t.db)).id, imageId: ids[0]! })

  const { items } = boardsSchema.parse(await (await client.get('/favorites/boards')).json())
  expect(items.map(({ id, name, count, covers }) => ({ id, name, count, covers: covers.map((c) => c.title) }))).toEqual([
    { id: 'moda', name: 'Moda', count: 1, covers: ['Abrigo'] },
    { id: 'unas', name: 'Uñas', count: 4, covers: ['Rosa', 'Lunares', 'Verde 100%'] },
  ])

  const titles = async (query: string) =>
    favoritesSchema.parse(await (await client.get(`/favorites?${query}`)).json()).items.map((i) => i.title)
  expect(await titles('categoria=unas')).toEqual(['Rosa', 'Lunares', 'Verde 100%', 'Francés clásico'])
  expect(await titles('q=frances')).toEqual(['Francés clásico'])
  expect(await titles('q=UÑAS')).toHaveLength(4)
  expect(await titles('q=%25')).toEqual(['Verde 100%'])
  expect(await titles('q=nada+de+esto')).toEqual([])
  expect((await t.visitor().get('/favorites/boards')).status).toBe(401)
})
