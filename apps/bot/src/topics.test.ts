import { schema } from '@vizora/db'
import { eq } from 'drizzle-orm'
import { afterAll, beforeEach, expect, test } from 'vitest'
import { createTestBot, idea } from './testing.ts'
import { chooseTopics } from './topics.ts'

const t = await createTestBot()
afterAll(() => t.close())
beforeEach(() => t.reset())

const search = (query: string, results: number) => ({ query, normalized: query, results })

test('de 10, 6 salen de la demanda y 4 se reparten entre categorías activas', async () => {
  await t.db.insert(schema.searches).values([
    search('faros antiguos', 0), search('faros antiguos', 0), search('cactus enanos', 3),
    search('cocina azul', 5), search('gato', 40),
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
