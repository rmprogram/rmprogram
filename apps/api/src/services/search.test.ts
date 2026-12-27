import { createFakeAi, type AiProvider } from '@vizora/ai'
import { schema, updateSettings } from '@vizora/db'
import { searchResultSchema } from '@vizora/shared'
import { desc, eq } from 'drizzle-orm'
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest'
import { createTestApp, insertImages } from '../testing.ts'
import { MIN_SIMILARITY, searchImages } from './search.ts'

/** Vector con un parecido exacto frente a `AXIS`. */
function vector(similarity: number): number[] {
  const v = new Array<number>(schema.EMBEDDING_DIMENSIONS).fill(0)
  v[0] = similarity
  v[1] = Math.sqrt(1 - similarity ** 2)
  return v
}
const AXIS = vector(1)
const FAR = vector(0)

/** Proveedor que siempre entiende la consulta como `AXIS`. */
function stubAi(options: { name?: AiProvider['name']; fail?: boolean; costUsd?: number; hang?: boolean } = {}) {
  const calls: string[] = []
  const ai: AiProvider = {
    ...createFakeAi(),
    name: options.name ?? 'fake',
    async embed(texts) {
      calls.push(...texts)
      if (options.hang) await new Promise(() => {})
      if (options.fail) throw new Error('sin servicio')
      return { vectors: texts.map(() => AXIS), costUsd: options.costUsd ?? 0 }
    },
  }
  return { ai, calls }
}

let t: Awaited<ReturnType<typeof createTestApp>>
beforeAll(async () => { t = await createTestApp() })
afterAll(() => t.close())
beforeEach(async () => {
  for (const table of [schema.searches, schema.events, schema.spend, schema.settings, schema.images]) await t.db.delete(table)
  await t.db.update(schema.categories).set({ active: true })
})

const add = (title: string, extra: Partial<Parameters<typeof insertImages>[1][number]> = {}) =>
  insertImages(t.db, [{ title, categoryId: 'unas', embedding: FAR, ...extra }]).then(([id]) => id!)

const find = (q: string, ai = stubAi().ai, extra: { offset?: number; limit?: number; viewerId?: string } = {}) =>
  searchImages({ db: t.db, ai }, { q, offset: 0, limit: 20, ...extra })

const get = async (q: string, visitor = t.visitor(), query = '') => {
  const r = await visitor.get(`/search?q=${encodeURIComponent(q)}${query}`)
  expect(r.status).toBe(200)
  return searchResultSchema.parse(await r.json())
}

describe('palabras y significado', () => {
  test('ignora tildes y mayúsculas, en ambos sentidos', async () => {
    const id = await add('Canción de cuna')
    const other = await add('Cancion sin tilde')
    for (const q of ['cancion', 'CANCIÓN', 'canciones']) expect((await find(q)).ids.sort()).toEqual([id, other].sort())
  })

  test('combina las dos listas por rango recíproco', async () => {
    const both = await add('Jardín con sendero', { embedding: vector(0.8) })
    const onlyWords = await add('Jardín', { description: 'jardín jardín', tags: ['jardín'] })
    const onlyMeaning = await add('Patio verde', { embedding: vector(0.9) })
    const { ids, total } = await find('jardín')
    expect(total).toBe(3)
    expect(ids[0]).toBe(both)
    expect(ids.slice(1).sort()).toEqual([onlyWords, onlyMeaning].sort())
  })

  test('omite lo que se parece poco', async () => {
    const near = await add('Uno', { embedding: vector(MIN_SIMILARITY.fake + 0.05) })
    await add('Dos', { embedding: vector(MIN_SIMILARITY.fake - 0.05) })
    expect((await find('xilófono')).ids).toEqual([near])
  })

  test('el umbral depende del proveedor', async () => {
    await add('Uno', { embedding: vector((MIN_SIMILARITY.fake + MIN_SIMILARITY.openai) / 2) })
    expect((await find('xilófono')).total).toBe(1)
    expect((await find('xilófono', stubAi({ name: 'openai' }).ai)).total).toBe(0)
  })

  test('el nombre de la categoría también cuenta como palabra', async () => {
    const id = await add('Sin pistas', { categoryId: 'fondos' })
    expect((await find('fondos de pantalla')).ids).toEqual([id])
  })

  test('solo publicadas de categorías activas', async () => {
    await add('Gato oculto', { status: 'hidden', embedding: AXIS })
    await add('Gato apagado', { categoryId: 'autos', embedding: AXIS })
    const ok = await add('Gato visible')
    await t.db.update(schema.categories).set({ active: false }).where(eq(schema.categories.id, 'autos'))
    expect((await find('gato')).ids).toEqual([ok])
  })

  test('los signos no excluyen ni rompen nada', async () => {
    const id = await add('Gato dormido')
    expect((await find('-perro')).ids).toEqual([])
    expect((await find('"gato" & | ! :* \u0000')).ids).toEqual([id])
  })
})

describe('el significado cuesta una sola vez', () => {
  test('una búsqueda repetida usa la memoria', async () => {
    const { ai, calls } = stubAi()
    await Promise.all([find('gato', ai), find('  GATO ', ai)])
    await find('gato', ai)
    expect(calls).toEqual(['gato'])
  })

  test('si falla el servicio busca por palabras y luego vuelve a intentar', async () => {
    const id = await add('Gato dormido')
    await add('Otra', { embedding: AXIS })
    const { ai, calls } = stubAi({ fail: true, name: 'openai' })
    expect((await find('gato', ai)).ids).toEqual([id])
    await find('gato', ai)
    expect(calls).toHaveLength(2)
    expect((await t.db.select().from(schema.spend)).map((s) => s.status)).toEqual(['released', 'released'])
  })

  test('si el servicio no responde, no se queda esperando', async () => {
    const id = await add('Gato dormido')
    expect((await find('gato', stubAi({ hang: true }).ai)).ids).toEqual([id])
  }, 10_000)

  test('con OpenAI aparta saldo y anota el costo real', async () => {
    await find('gato', stubAi({ name: 'openai', costUsd: 0.0000004 }).ai)
    const rows = await t.db.select().from(schema.spend)
    expect(rows).toMatchObject([{ kind: 'embedding', status: 'settled', amountUsd: 0.000001 }])
  })

  test('sin saldo busca solo por palabras y no llama', async () => {
    await updateSettings(t.db, { monthlyLimitUsd: 0 })
    const id = await add('Gato dormido')
    await add('Otra', { embedding: AXIS })
    const { ai, calls } = stubAi({ name: 'openai' })
    expect((await find('gato', ai)).ids).toEqual([id])
    expect(calls).toEqual([])
  })
})

describe('páginas', () => {
  test('no repiten ni saltan, aunque lleguen imágenes nuevas entre una y otra', async () => {
    const first = await insertImages(t.db, Array.from({ length: 7 }, (_, i) => ({ title: `Gato ${i}`, categoryId: 'animales', embedding: FAR })))
    const { ai } = stubAi()
    const seen: string[] = []
    for (let offset = 0; offset < 7; offset += 3) {
      const page = await find('gato', ai, { offset, limit: 3, viewerId: 'a' })
      expect(page.total).toBe(7)
      seen.push(...page.ids)
      await add(`Gato nuevo ${offset}`)
    }
    expect([...seen].sort()).toEqual([...first].sort())
  })
})

describe('GET /search', () => {
  test('canCreate es verdadero con 11 y falso con 12', async () => {
    await insertImages(t.db, Array.from({ length: 11 }, (_, i) => ({ title: `Gato ${i}`, categoryId: 'animales', embedding: FAR })))
    expect((await get('gato')).canCreate).toBe(true)
    await add('Gato doce')
    const full = await get('gato', t.visitor(), '&limit=5')
    expect(full).toMatchObject({ canCreate: false, nextOffset: 5 })
    expect(full.items).toHaveLength(5)
    expect((await get('gato', t.visitor(), '&offset=10&limit=5')).nextOffset).toBeNull()
  })

  test.each([
    ['vacía', ''], ['espacios', '    '], ['emojis', '🐱🌸'], ['signos', '%_\'"'], ['barra', '\\'],
    ['500 letras', 'a'.repeat(500)], ['500 emojis', '🐱'.repeat(500)], ['control', '\u0000\u0001'],
  ])('consulta %s responde 200', async (_, q) => {
    await get(q)
  })

  test('recorta a 100 letras', async () => {
    await get('a'.repeat(500))
    expect((await t.db.select().from(schema.searches))[0]!.query).toHaveLength(100)
  })

  test('no guarda ni puntúa lo que no tiene letras ni números', async () => {
    for (const q of ['', '🐱', '%_\'"']) expect(await get(q)).toMatchObject({ items: [], canCreate: false, nextOffset: null })
    expect((await get('')).canCreate).toBe(false)
    expect(await t.db.select().from(schema.searches)).toEqual([])
    expect(await t.db.select().from(schema.events)).toEqual([])
  })

  test('sin parámetro q responde 200 y con límites inválidos 400', async () => {
    expect((await t.visitor().get('/search')).status).toBe(200)
    for (const bad of ['offset=-1', 'limit=0', 'limit=41', 'offset=x']) {
      expect((await t.visitor().get(`/search?q=a&${bad}`)).status).toBe(400)
    }
  })

  test('guarda la búsqueda y suma puntos a la categoría dominante solo en la primera página', async () => {
    await add('Gato uno', { categoryId: 'animales' })
    await add('Gato dos', { categoryId: 'animales' })
    await add('Gato tres', { categoryId: 'arte' })
    const v = t.visitor()
    await get('  Gáto ', v, '&limit=2')
    await get('gáto', v, '&offset=2&limit=2')
    const saved = await t.db.select().from(schema.searches).orderBy(desc(schema.searches.createdAt))
    expect(saved).toMatchObject([{ query: 'Gáto', normalized: 'gato', results: 3, viewerId: v.viewerId() }])
    const events = await t.db.select().from(schema.events)
    expect(events).toMatchObject([{ kind: 'search', categoryId: 'animales', points: 3, viewerId: v.viewerId(), imageId: null }])
  })

  test('sin resultados se guarda con cero y no suma puntos', async () => {
    expect((await get('dinosaurio')).canCreate).toBe(true)
    expect(await t.db.select().from(schema.searches)).toMatchObject([{ results: 0 }])
    expect(await t.db.select().from(schema.events)).toEqual([])
  })
})
