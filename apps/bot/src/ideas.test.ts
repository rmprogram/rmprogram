import { createFakeAi, type AiProvider } from '@vizora/ai'
import { schema } from '@vizora/db'
import { afterAll, beforeEach, expect, test } from 'vitest'
import { writeIdeas } from './ideas.ts'
import { createTestBot, idea } from './testing.ts'
import { createWallet } from './wallet.ts'

type Asked = Parameters<AiProvider['writeIdeas']>[0]
const fake = createFakeAi()
let asked: Asked[] = []
let answer: (input: Asked) => string[]
/** Vectores a mano: el primer número es el parecido con [1, 0, …]. */
const alike = (likeness: number) => [likeness, Math.sqrt(1 - likeness ** 2), ...Array.from({ length: 1534 }, () => 0)]
let vectors: Record<string, number[]> = {}

const t = await createTestBot({
  ...fake,
  async writeIdeas(input) {
    asked.push({ ...input, avoid: [...input.avoid] })
    return { ideas: answer(input).map((title) => idea(title)), costUsd: 0 }
  },
  async embed(texts) {
    return { vectors: texts.map((text) => Object.entries(vectors).find(([title]) => text.includes(title))![1]), costUsd: 0 }
  },
})
afterAll(() => t.close())
beforeEach(async () => { await t.reset(); asked = []; vectors = {} })

const save = (id: string, title: string, popularity = 0, embedding = alike(1)) => t.db.insert(schema.images).values({
  id, title, popularity, embedding, categoryId: 'motos', description: '', alt: '', prompt: '', shape: 'square',
  width: 1, height: 1, color: '#000000', model: 'x', tags: [],
})
const write = (count: number) => writeIdeas(t.deps, createWallet(t.db, {}), Array.from({ length: count }, () => ({ categoryId: 'motos' })))

test('le cuenta al que escribe lo que más gusta y cuántas hay, sin repetir turno al reintentar', async () => {
  await save('a', 'Poco vista')
  await save('b', 'Favorita', 9)
  await save('c', 'Algo querida', 2)
  vectors = { Copia: alike(0.95), Nueva: alike(0) }
  answer = () => [asked.length === 1 ? 'Copia' : 'Nueva']
  const { ideas } = await write(1)
  expect(ideas.map((i) => i.idea.title)).toEqual(['Nueva'])
  expect(asked.map((a) => a.made)).toEqual([3, 4])
  expect(asked[0]!.liked).toEqual(['Favorita', 'Algo querida'])
})

test('descarta la misma idea contada de otra forma y deja pasar una distinta de la misma categoría', async () => {
  await save('a', 'Broches de pluma')
  vectors = { 'Broches delicados': alike(0.82), 'Casco pintado': alike(0.75) }
  answer = ({ count }) => ['Broches delicados', 'Casco pintado'].slice(0, count)
  const { ideas } = await write(2)
  expect(ideas.map((i) => i.idea.title)).toEqual(['Casco pintado'])
})

test('una idea que nombra una marca real no llega a pagarse', async () => {
  vectors = { 'Yamaha azul en la costa': alike(0), 'Kaventa azul en la costa': alike(0) }
  answer = () => [asked.length === 1 ? 'Yamaha azul en la costa' : 'Kaventa azul en la costa']
  const { ideas, rejected } = await write(1)
  expect(ideas.map((i) => i.idea.title)).toEqual(['Kaventa azul en la costa'])
  expect(rejected).toBe(1)
})

test('a quien pide un tema concreto no se le descartan ideas por ser del mismo tema', async () => {
  await save('a', 'Cheesecake con fresas')
  vectors = { 'Cheesecake en capas': alike(0.83), 'Cheesecake con las mismas fresas': alike(0.9) }
  answer = () => [asked.length === 1 ? 'Cheesecake con las mismas fresas' : 'Cheesecake en capas']
  const { ideas } = await writeIdeas(t.deps, createWallet(t.db, {}), [{ categoryId: 'motos', topic: 'cheesecake de fresa' }])
  expect(ideas.map((i) => i.idea.title)).toEqual(['Cheesecake en capas'])
})
