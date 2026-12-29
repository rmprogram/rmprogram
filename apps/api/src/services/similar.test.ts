import { schema } from '@vizora/db'
import { CATEGORIES, categoriesSchema, pageSchema } from '@vizora/shared'
import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest'
import { createTestApp, insertImages, insertUser } from '../testing.ts'

function vector(similarity: number): number[] {
  const v = new Array<number>(schema.EMBEDDING_DIMENSIONS).fill(0)
  v[0] = similarity
  v[1] = Math.sqrt(1 - similarity ** 2)
  return v
}

let t: Awaited<ReturnType<typeof createTestApp>>
beforeAll(async () => { t = await createTestApp() })
afterAll(() => t.close())
beforeEach(async () => {
  await t.db.delete(schema.images)
  await t.db.update(schema.categories).set({ active: true })
})

const add = (title: string, extra: Partial<Parameters<typeof insertImages>[1][number]> = {}) =>
  insertImages(t.db, [{ title, categoryId: 'unas', ...extra }]).then(([id]) => id!)

const similar = async (id: string, query = '', visitor = t.visitor()) => {
  const r = await visitor.get(`/images/${id}/similar${query}`)
  expect(r.status).toBe(200)
  return pageSchema.parse(await r.json())
}

test('parecidas ordena por significado y excluye la propia, las ocultas y las categorías apagadas', async () => {
  const source = await add('Origen', { embedding: vector(1) })
  const close = await add('Cerca', { embedding: vector(0.9) })
  const far = await add('Lejos', { embedding: vector(0.1) })
  await add('Oculta', { embedding: vector(1), status: 'hidden' })
  await add('Apagada', { embedding: vector(1), categoryId: 'autos' })
  await t.db.update(schema.categories).set({ active: false }).where(eq(schema.categories.id, 'autos'))
  const page = await similar(source)
  expect(page.items.map((i) => i.id)).toEqual([close, far])
  expect(page.nextOffset).toBeNull()
})

test('parecidas entrega páginas completas aunque el filtro descarte casi todo', async () => {
  const source = await add('Origen', { embedding: vector(1) })
  await insertImages(t.db, Array.from({ length: 300 }, (_, i) => ({ title: `Oculta ${i}`, categoryId: 'unas', embedding: vector(0.99), status: 'hidden' as const })))
  const visible = await insertImages(t.db, Array.from({ length: 50 }, (_, i) => ({ title: `Visible ${i}`, categoryId: 'unas', embedding: vector(0.5 - i / 1000) })))
  const v = t.visitor()
  const seen: string[] = []
  let offset: number | null = 0
  while (offset !== null) {
    const page = await similar(source, `?offset=${offset}&limit=20`, v)
    seen.push(...page.items.map((i) => i.id))
    offset = page.nextOffset
    await add(`Nueva ${seen.length}`, { embedding: vector(0.95) })
  }
  expect(seen).toEqual(visible)
})

test('parecidas de una oculta o inexistente es 404', async () => {
  const hidden = await add('Oculta', { status: 'hidden' })
  for (const id of [hidden, 'nada', '%00']) expect((await t.visitor().get(`/images/${id}/similar`)).status).toBe(404)
})

test('una galería nueva muestra todas las categorías activas', async () => {
  const { items } = categoriesSchema.parse(await (await t.visitor().get('/categories')).json())
  expect(items).toHaveLength(CATEGORIES.length)
})

test('cada categoría con imágenes trae la portada más popular, y si empatan la más reciente', async () => {
  const old = new Date('2026-01-01')
  await add('Uña popular', { popularity: 5, createdAt: old })
  await add('Uña nueva', { popularity: 1 })
  await add('Uña oculta', { popularity: 9, status: 'hidden' })
  await add('Boda oculta', { categoryId: 'bodas', status: 'hidden' })
  await add('Vestido', { categoryId: 'moda' })
  await add('Auto viejo', { categoryId: 'autos', createdAt: old })
  const recent = await add('Auto nuevo', { categoryId: 'autos' })
  await t.db.update(schema.categories).set({ active: false }).where(eq(schema.categories.id, 'moda'))
  const user = await insertUser(t.db)
  await t.db.insert(schema.favorites).values({ userId: user.id, imageId: recent })

  const { items } = categoriesSchema.parse(await (await t.as(user).get('/categories')).json())
  const cover = (id: string) => items.find((c) => c.id === id)?.cover
  // Ni las apagadas ni las que no tienen nada que mostrar.
  expect(items.map((i) => i.id)).toEqual(CATEGORIES.map((c) => c.id).filter((id) => id === 'unas' || id === 'autos'))
  expect(cover('unas')?.title).toBe('Uña popular')
  expect(cover('autos')).toMatchObject({ title: 'Auto nuevo', saved: true })
})

test('la portada evita las fotos casi negras mientras haya otra', async () => {
  await add('Uña de noche', { popularity: 9, color: '#080818' })
  await add('Uña clara', { popularity: 1, color: '#c8b8a8' })
  await add('Uña azul oscuro', { popularity: 0, color: '#1020c8' })
  await add('Auto de noche', { categoryId: 'autos', color: '#181818' })

  const { items } = categoriesSchema.parse(await (await t.visitor().get('/categories')).json())
  expect(items.map((c) => [c.id, c.cover?.title])).toEqual(
    expect.arrayContaining([['unas', 'Uña clara'], ['autos', 'Auto de noche']]))
})
