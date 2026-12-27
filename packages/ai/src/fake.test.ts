import sharp from 'sharp'
import { expect, test } from 'vitest'
import { createAi, createFakeAi, SHAPE_SIZE, type Shape } from './index.ts'

const ai = createFakeAi()
const cos = (a: number[], b: number[]) => a.reduce((s, x, i) => s + x * b[i]!, 0)

test('la misma descripción da la misma imagen', async () => {
  const [a, b, c] = await Promise.all(['gato naranja', 'gato naranja', 'gato negro'].map((prompt) => ai.generate({ prompt, shape: 'square' })))
  expect(a!.image.equals(b!.image)).toBe(true)
  expect(a!.image.equals(c!.image)).toBe(false)
})

test.each(Object.keys(SHAPE_SIZE) as Shape[])('la forma %s tiene su medida', async (shape) => {
  const { image } = await ai.generate({ prompt: 'playa', shape })
  expect(await sharp(image).metadata()).toMatchObject(SHAPE_SIZE[shape])
})

test('los textos parecidos quedan cerca', async () => {
  const { vectors: [naranja, negro, auto] } = await ai.embed(['gato naranja', 'gato negro', 'auto deportivo'])
  expect(naranja).toHaveLength(1536)
  expect(cos(naranja!, negro!)).toBeGreaterThan(cos(naranja!, auto!) + 0.2)
})

test('las ideas no repiten títulos y respetan el tema pedido', async () => {
  const category = { id: 'unas', name: 'Uñas' }
  const first = (await ai.writeIdeas({ category, count: 30, avoid: [] })).ideas.map((i) => i.title)
  const second = (await ai.writeIdeas({ category, count: 30, avoid: first })).ideas.map((i) => i.title)
  expect(new Set([...first, ...second]).size).toBe(60)
  const { ideas } = await ai.writeIdeas({ category, count: 2, topic: 'uñas de luna', avoid: [] })
  expect(ideas.every((i) => i.title.startsWith('Uñas de luna'))).toBe(true)
})

test('el filtro rechaza lo no permitido', async () => {
  expect((await ai.moderate({ text: 'Persona desnuda' })).allowed).toBe(false)
  expect((await ai.moderate({ text: 'Playa' })).allowed).toBe(true)
})

test('sin clave se usa siempre el generador de mentira', () => {
  expect(createAi({ AI_PROVIDER: 'openai' }).name).toBe('fake')
  expect(createAi({ OPENAI_API_KEY: 'x' }).name).toBe('fake')
})
