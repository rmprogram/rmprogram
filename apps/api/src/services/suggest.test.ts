import { schema } from '@vizora/db'
import { suggestionsSchema } from '@vizora/shared'
import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, expect, test } from 'vitest'
import { createTestApp, insertImages } from '../testing.ts'

let t: Awaited<ReturnType<typeof createTestApp>>
beforeAll(async () => {
  t = await createTestApp()
  await insertImages(t.db, [
    { title: 'Uñas con flores', categoryId: 'unas', tags: ['manicura', 'flores'] },
    { title: 'Ramo de flores', categoryId: 'bodas', tags: ['Flores', 'ramo'] },
    { title: 'Flamenco secreto', categoryId: 'animales', tags: ['flamenco'], status: 'hidden' },
    { title: 'Flecha apagada', categoryId: 'autos', tags: ['flecha'] },
  ])
  await t.db.update(schema.categories).set({ active: false }).where(eq(schema.categories.id, 'autos'))
})
afterAll(() => t.close())

const suggest = async (q: string) => {
  const r = await t.visitor().get(`/search/suggestions?q=${encodeURIComponent(q)}`)
  expect(r.status).toBe(200)
  return suggestionsSchema.parse(await r.json()).items
}

test('salen de categorías, etiquetas y títulos publicados, sin repetirse', async () => {
  expect(await suggest('FL')).toEqual(['Flores y ramos', 'flores', 'Ramo de flores', 'Uñas con flores'])
  expect(await suggest('una')).toEqual(['Uñas', 'Uñas con flores'])
})

test('nunca salen de lo que escribieron otras personas', async () => {
  await t.visitor().get('/search?q=palabrasecreta')
  expect(await suggest('palabra')).toEqual([])
})

test('sin letras o números no sugiere nada y no falla', async () => {
  for (const q of ['', '🐱', '%_\'"', '\u0000', 'z'.repeat(500)]) expect(await suggest(q)).toEqual([])
})

test('son pocas', async () => {
  await insertImages(t.db, Array.from({ length: 20 }, (_, i) => ({ title: `Perro ${i}`, categoryId: 'animales' })))
  expect(await suggest('perro')).toHaveLength(8)
})
