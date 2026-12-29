import { schema } from '@vizora/db'
import { eq } from 'drizzle-orm'
import { afterAll, beforeEach, expect, test } from 'vitest'
import { createTestBot, idea } from './testing.ts'
import { chooseTopics } from './topics.ts'

const t = await createTestBot()
afterAll(() => t.close())
beforeEach(() => t.reset())

const people = async (count: number) =>
  (await t.db.insert(schema.viewers).values(Array.from({ length: count }, () => ({}))).returning()).map((v) => v.id)
const search = (query: string, results: number, viewerId: string) => ({ query, normalized: query, results, viewerId })

test('de 10, 6 salen de la demanda y 4 se reparten entre categorías activas', async () => {
  const [a, b, c] = await people(3) as [string, string, string]
  await t.db.insert(schema.searches).values([
    search('faros antiguos', 0, a), search('faros antiguos', 0, b), search('faros antiguos', 0, c),
    search('cactus enanos', 3, a), search('cactus enanos', 3, b),
    search('cocina azul', 5, a), search('cocina azul', 5, b), search('gato', 40, a),
  ])
  await t.db.update(schema.categories).set({ active: false }).where(eq(schema.categories.id, 'autos'))
  const chosen = await chooseTopics(t.db, 10)
  await t.db.update(schema.categories).set({ active: true })
  expect(chosen).toHaveLength(10)
  const demand = chosen.filter((c) => c.topic)
  expect(demand).toHaveLength(6)
  expect(new Set(demand.map((c) => c.topic))).toEqual(new Set(['faros antiguos', 'cactus enanos', 'cocina azul']))
  expect(demand[0]!.topic).toBe('faros antiguos')
  const spread = chosen.filter((c) => !c.topic).map((c) => c.categoryId)
  expect(new Set(spread).size).toBe(4)
  expect(chosen.map((c) => c.categoryId)).not.toContain('autos')
})

test('una sola persona no decide lo que crea el bot', async () => {
  const [a] = await people(1) as [string]
  const { vectors } = await t.ai.embed(['moto'])
  await t.db.insert(schema.images).values({
    id: 'img1', categoryId: 'motos', title: 'Moto roja', description: '', alt: '', prompt: '', shape: 'square',
    width: 1, height: 1, color: '#000000', embedding: vectors[0]!, model: 'x', tags: ['moto'],
  })
  await t.db.insert(schema.searches).values([
    // Letras al azar: nada en la galería se le parece y nadie más lo pidió.
    ...Array.from({ length: 24 }, (_, i) => search(`asdf jkl ${i}`, 0, a)),
    ...['azul', 'verde', 'negra', 'blanca', 'vieja'].map((color) => search(`moto ${color}`, 1, a)),
  ])
  const topics = (await chooseTopics(t.db, 40)).map((c) => c.topic).filter((topic) => topic !== undefined)
  expect(topics.filter((topic) => topic.startsWith('asdf'))).toHaveLength(0)
  expect(new Set(topics).size).toBeLessThanOrEqual(3)
})

test('lo nuevo que piden varias personas va a la categoría que diga el parecido', async () => {
  const [a, b] = await people(2) as [string, string]
  await t.db.insert(schema.searches).values([search('patineta eléctrica', 0, a), search('patineta eléctrica', 0, b)])
  const chosen = await chooseTopics(t.db, 10, async () => 'motos')
  expect(chosen.find((c) => c.topic === 'patineta eléctrica')?.categoryId).toBe('motos')
})

test('sin demanda todo se reparte', async () => {
  const chosen = await chooseTopics(t.db, 10)
  expect(new Set(chosen.map((c) => c.categoryId)).size).toBe(10)
})

test('una categoría que alguien está agotando cuenta como demanda', async () => {
  const [viewer] = await t.db.insert(schema.viewers).values({}).returning()
  const ai = t.ai
  const { vectors } = await ai.embed(['moto'])
  const i = idea('moto')
  await t.db.insert(schema.images).values({
    id: 'img1', categoryId: 'autos', title: i.title, description: '', alt: '', prompt: '', shape: 'square',
    width: 1, height: 1, color: '#000000', embedding: vectors[0]!, model: 'x',
  })
  await t.db.insert(schema.events).values({ viewerId: viewer!.id, kind: 'open', imageId: 'img1', points: 1 })
  await t.db.insert(schema.impressions).values({ viewerId: viewer!.id, imageId: 'img1' })
  const chosen = await chooseTopics(t.db, 5)
  expect(chosen.filter((c) => c.categoryId === 'autos').length).toBeGreaterThanOrEqual(2)
})

test('de lo que se reparte, la mitad va a las categorías que más guardan y descargan', async () => {
  const { vectors } = await t.ai.embed(['x'])
  const image = (id: string, categoryId: string, popularity: number) => ({
    id, categoryId, popularity, title: id, description: '', alt: '', prompt: '', shape: 'square' as const,
    width: 1, height: 1, color: '#000000', embedding: vectors[0]!, model: 'x', tags: [],
  })
  await t.db.insert(schema.images).values([image('a', 'motos', 9), image('b', 'motos', 4), image('c', 'flores', 2), image('d', 'comida', 0)])
  const chosen = (await chooseTopics(t.db, 12)).map((c) => c.categoryId)
  const times = (id: string) => chosen.filter((c) => c === id).length
  expect(times('motos') + times('flores')).toBe(6)
  expect(times('motos')).toBeGreaterThanOrEqual(times('flores'))
  // Lo demás sigue llenando las que tienen menos.
  expect(new Set(chosen).size).toBe(8)
})

test('las que esperan revisión cuentan: no se encarga más de lo mismo mientras tanto', async () => {
  const active = (await t.db.select().from(schema.categories)).filter((c) => c.active)
  const { vectors } = await t.ai.embed(['x'])
  await t.db.insert(schema.images).values(active.filter((c) => c.id !== 'motos').map((c) => ({
    id: `r-${c.id}`.slice(0, 30), categoryId: c.id, title: c.name, description: '', alt: '', prompt: '', shape: 'square' as const,
    width: 1, height: 1, color: '#000000', embedding: vectors[0]!, model: 'x', status: 'review' as const,
  })))
  expect((await chooseTopics(t.db, 1))[0]!.categoryId).toBe('motos')
})

test('lo que se busca y ya espera revisión no se encarga otra vez', async () => {
  const [a, b] = await people(2) as [string, string]
  await t.db.insert(schema.searches).values(['patineta eléctrica', 'cactus enanos'].flatMap((q) => [search(q, 0, a), search(q, 0, b)]))
  const { vectors } = await t.ai.embed(['x'])
  await t.db.insert(schema.images).values({
    id: 'p1', categoryId: 'motos', title: 'Patineta eléctrica roja', description: '', alt: '', prompt: '', shape: 'square',
    width: 1, height: 1, color: '#000000', embedding: vectors[0]!, model: 'x', status: 'review',
  })
  const topics = (await chooseTopics(t.db, 10)).map((c) => c.topic)
  expect(topics).toContain('cactus enanos')
  expect(topics).not.toContain('patineta eléctrica')
})
