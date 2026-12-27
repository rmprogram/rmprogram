import { schema } from '@vizora/db'
import { createTestDb } from '@vizora/db/testing'
import { CATEGORIES } from '@vizora/shared'
import { eq, sql } from 'drizzle-orm'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { insertImages } from '../testing.ts'
import { recordEvent } from './events.ts'
import { buildFeed, type FeedRequest } from './feed.ts'

const NOW = new Date('2026-06-01T12:00:00Z')

/** Azar repetible. */
function seeded(seed = 1) {
  return () => {
    seed = (Math.imul(seed, 48271) >>> 0) % 2147483647
    return seed / 2147483647
  }
}

let t: Awaited<ReturnType<typeof createTestDb>>
beforeEach(async () => { t = await createTestDb() })
afterEach(async () => { await t.close() })

async function viewer(topics: string[] = []) {
  const [row] = await t.db.insert(schema.viewers).values({ topics }).returning()
  return row!.id
}

/** `perCategory` imágenes de cada categoría, con títulos que comparten la categoría. */
async function gallery(perCategory = 12, categories = CATEGORIES.map((c) => c.id)) {
  await insertImages(t.db, categories.flatMap((categoryId) => Array.from({ length: perCategory }, (_, i) => ({
    title: `${categoryId} muestra ${i}`, categoryId,
  }))))
  const rows = await t.db.select({ id: schema.images.id, category: schema.images.categoryId }).from(schema.images)
  const categoryOf = new Map(rows.map((r) => [r.id, r.category]))
  return { categoryOf, of: (category: string) => rows.filter((r) => r.category === category).map((r) => r.id) }
}

const feed = (viewerId: string, extra: Partial<FeedRequest> = {}) =>
  buildFeed(t.db, { viewerId, limit: 20, exclude: [], shown: [], now: NOW, random: seeded(), ...extra })

const see = (viewerId: string, imageIds: string[], at = (_: number) => NOW) =>
  t.db.insert(schema.impressions).values(imageIds.map((imageId, i) => ({ viewerId, imageId, seenAt: at(i) })))

function longestRun(categories: string[]): number {
  let best = 0
  let run = 0
  categories.forEach((c, i) => {
    run = c === categories[i - 1] ? run + 1 : 1
    best = Math.max(best, run)
  })
  return best
}

describe('buildFeed', () => {
  it('lo mostrado hace un momento va al final, sin dejar la página corta', async () => {
    await gallery(30, ['autos'])
    const v = await viewer()
    const first = (await feed(v)).ids
    const second = (await feed(v, { shown: first })).ids
    expect(second).toHaveLength(20)
    // Quedaban 10 sin mostrar: salen primero y después vuelven las que salieron antes.
    expect(second.slice(0, 10).some((id) => first.includes(id))).toBe(false)
    expect(second.slice(10).sort()).toEqual(first.slice(0, 10).sort())
  })

  it('galería vacía', async () => {
    expect(await feed(await viewer())).toEqual({ ids: [], repeated: false })
  })

  it('sin historial mezcla populares y recientes de al menos 5 categorías', async () => {
    const g = await gallery()
    // Los populares deben asomar aunque haya muchas más imágenes.
    const popular = g.of('autos').slice(0, 2)
    for (const id of popular) await t.db.update(schema.images).set({ popularity: 50 }).where(eq(schema.images.id, id))
    const { ids, repeated } = await feed(await viewer())
    expect(repeated).toBe(false)
    expect(new Set(ids).size).toBe(20)
    expect(ids).toEqual(expect.arrayContaining(popular))
    const categories = ids.map((id) => g.categoryOf.get(id)!)
    expect(new Set(categories).size).toBeGreaterThanOrEqual(5)
    expect(longestRun(categories)).toBeLessThanOrEqual(3)
  })

  it('quien guardó 5 de uñas ve sobre todo uñas y algo distinto', async () => {
    const g = await gallery(30)
    const id = await viewer()
    const saved = g.of('unas').slice(0, 5)
    for (const imageId of saved) await recordEvent(t.db, { viewerId: id, kind: 'save', imageId, now: NOW })
    await see(id, saved)
    const { ids } = await feed(id)
    const categories = ids.map((i) => g.categoryOf.get(i)!)
    expect(ids).toHaveLength(20)
    expect(categories.filter((c) => c === 'unas').length).toBeGreaterThanOrEqual(10)
    expect(categories.filter((c) => c !== 'unas').length).toBeGreaterThanOrEqual(3)
    expect(longestRun(categories)).toBeLessThanOrEqual(3)
    expect(ids.filter((i) => saved.includes(i))).toEqual([])
  })

  it('no repite categoría más de 3 veces al pasar de una página a otra', async () => {
    const g = await gallery(40, ['unas', 'comida'])
    const id = await viewer(['unas'])
    const first = await feed(id)
    const second = await feed(id, { exclude: first.ids })
    const categories = [...first.ids, ...second.ids].map((i) => g.categoryOf.get(i)!)
    expect(longestRun(categories)).toBeLessThanOrEqual(3)
  })

  it('los temas elegidos influyen desde la primera carga', async () => {
    const g = await gallery()
    const { ids } = await feed(await viewer(['moda', 'arte', 'autos']))
    const liked = ids.filter((i) => ['moda', 'arte', 'autos'].includes(g.categoryOf.get(i)!))
    expect(liked.length).toBeGreaterThanOrEqual(14)
  })

  it('un gusto más débil también tiene su parte', async () => {
    const g = await gallery(40)
    const id = await viewer()
    const nails = g.of('unas').slice(0, 12)
    const cars = g.of('autos').slice(0, 3)
    for (const imageId of [...nails, ...cars]) await recordEvent(t.db, { viewerId: id, kind: 'save', imageId, now: NOW })
    await see(id, [...nails, ...cars])
    for (let seed = 1; seed <= 5; seed++) {
      const categories = (await feed(id, { random: seeded(seed) })).ids.map((i) => g.categoryOf.get(i)!)
      const count = (category: string) => categories.filter((c) => c === category).length
      // Populares y distintas suman a lo más 6, así que el resto sale del reparto por gusto.
      expect(count('autos')).toBeGreaterThanOrEqual(2)
      expect(count('unas')).toBeGreaterThan(count('autos'))
    }
  })

  it('con tres temas de bienvenida, los tres salen en la primera página', async () => {
    const g = await gallery()
    const id = await viewer(['moda', 'arte', 'autos'])
    for (let seed = 1; seed <= 5; seed++) {
      const categories = (await feed(id, { random: seeded(seed) })).ids.map((i) => g.categoryOf.get(i)!)
      for (const topic of ['moda', 'arte', 'autos']) {
        expect(categories.filter((c) => c === topic).length).toBeGreaterThanOrEqual(3)
      }
    }
  })

  it('lo que un gusto no puede llenar pasa a los demás', async () => {
    const g = await gallery(20)
    const id = await viewer(['moda', 'arte'])
    await see(id, g.of('arte').slice(1))
    const categories = (await feed(id)).ids.map((i) => g.categoryOf.get(i)!)
    expect(categories.filter((c) => c === 'arte')).toHaveLength(1)
    expect(categories.filter((c) => c === 'moda').length).toBeGreaterThanOrEqual(13)
  })

  it('nada visto ni excluido mientras queden nuevas', async () => {
    const g = await gallery(3)
    const id = await viewer(['unas'])
    const all = [...g.categoryOf.keys()]
    await see(id, all.slice(0, 20))
    const exclude = all.slice(20, 30)
    const { ids, repeated } = await feed(id, { exclude })
    expect(repeated).toBe(false)
    expect(ids).toHaveLength(20)
    expect(ids.filter((i) => all.slice(0, 30).includes(i))).toEqual([])
  })

  it('cuando quedan pocas nuevas completa la página con las vistas más antiguas', async () => {
    const g = await gallery(2)
    const id = await viewer()
    const all = [...g.categoryOf.keys()]
    const seen = all.slice(5)
    await see(id, seen, (i) => new Date(NOW.getTime() - (100 - i) * 60_000))
    const { ids, repeated } = await feed(id)
    expect(repeated).toBe(true)
    expect(ids).toHaveLength(20)
    expect([...ids.slice(0, 5)].sort()).toEqual(all.slice(0, 5).sort())
    expect([...ids.slice(5)].sort()).toEqual(seen.slice(0, 15).sort())
  })

  it('con todo visto repite primero lo más antiguo, y lo excluido no vuelve', async () => {
    const g = await gallery(2)
    const id = await viewer()
    const all = [...g.categoryOf.keys()]
    await see(id, all, (i) => new Date(NOW.getTime() - (100 - i) * 60_000))
    const result = await feed(id, { limit: 6, exclude: all.slice(0, 2) })
    expect(result).toEqual({ ids: all.slice(2, 8), repeated: true })
    expect(await feed(id, { exclude: all })).toEqual({ ids: [], repeated: false })
  })

  it('con category, solo esa', async () => {
    const g = await gallery()
    const { ids } = await feed(await viewer(['moda']), { category: 'comida' })
    expect([...ids].sort()).toEqual(g.of('comida').sort())
  })

  it('solo publicadas de categorías activas', async () => {
    const g = await gallery(3, ['unas', 'comida', 'moda'])
    const hidden = g.of('unas')[0]!
    await t.db.update(schema.images).set({ status: 'hidden' }).where(eq(schema.images.id, hidden))
    await t.db.update(schema.categories).set({ active: false }).where(eq(schema.categories.id, 'moda'))
    const id = await viewer(['moda'])
    const { ids } = await feed(id)
    expect(ids).toHaveLength(5)
    expect(ids).not.toContain(hidden)
    expect(ids.map((i) => g.categoryOf.get(i))).not.toContain('moda')
    expect((await feed(id, { category: 'moda' })).ids).toEqual([])
  })

  it('da páginas completas y sin repetidas hasta agotar una galería de 240', async () => {
    await gallery(12, CATEGORIES.slice(0, 20).map((c) => c.id))
    const id = await viewer()
    for (const imageId of (await feed(id)).ids.slice(0, 5)) {
      await recordEvent(t.db, { viewerId: id, kind: 'save', imageId, now: NOW })
    }
    const loaded: string[] = []
    for (let page = 0; page < 12; page++) {
      const { ids, repeated } = await feed(id, { exclude: loaded })
      expect(ids).toHaveLength(20)
      expect(repeated).toBe(false)
      loaded.push(...ids)
    }
    expect(new Set(loaded).size).toBe(240)
    expect((await feed(id, { exclude: loaded })).ids).toEqual([])
  })

  it('recargar cambia el resultado', async () => {
    await gallery()
    const id = await viewer(['moda'])
    expect((await feed(id)).ids).not.toEqual((await feed(id, { random: seeded(99) })).ids)
  })
})

describe('con 5.000 imágenes', () => {
  let big: Awaited<ReturnType<typeof createTestDb>>
  let viewerId: string

  beforeAll(async () => {
    big = await createTestDb()
    // Armar el índice al final y en paralelo es mucho más rápido que fila por fila.
    await big.db.execute(sql`drop index images_embedding_idx`)
    await big.db.execute(sql`
      insert into images (id, category_id, title, description, alt, prompt, shape, width, height, color, model, embedding)
      select 'img' || g, (select array_agg(id order by id) from categories)[1 + g % 20], 'Imagen ' || g, '', '', '',
        'square', 1, 1, '#ccc', 'prueba',
        (select array_agg(random() - 0.5) from generate_series(1, 1536) d where g > 0)::real[]::vector
      from generate_series(1, 5000) g`)
    await big.db.transaction(async (tx) => {
      await tx.execute(sql`set local maintenance_work_mem = '256MB'`)
      await tx.execute(sql`set local max_parallel_maintenance_workers = 4`)
      await tx.execute(sql`create index images_embedding_idx on images using hnsw (embedding vector_cosine_ops)`)
    })
    await big.db.execute(sql`analyze images`)
    const [row] = await big.db.insert(schema.viewers).values({}).returning()
    viewerId = row!.id
    for (let i = 1; i <= 15; i++) await recordEvent(big.db, { viewerId, kind: 'save', imageId: `img${i * 20}`, now: NOW })
    for (const query of ['1', '2', '3', '4', '5']) {
      await big.db.insert(schema.searches).values({ viewerId, query, normalized: `imagen ${query}`, results: 1 })
    }
    await big.db.execute(sql`insert into impressions (viewer_id, image_id) select ${viewerId}, 'img' || g from generate_series(1, 2000) g`)
  }, 180_000)
  afterAll(async () => { await big.close() })

  it('responde en menos de 300 ms', async () => {
    const request = { viewerId, limit: 20, exclude: Array.from({ length: 1000 }, (_, i) => `img${2001 + i}`), shown: [], now: NOW }
    await buildFeed(big.db, request)
    const start = performance.now()
    const { ids } = await buildFeed(big.db, request)
    const ms = performance.now() - start
    console.log(`feed con 5.000 imágenes: ${ms.toFixed(0)} ms`)
    expect(ids).toHaveLength(20)
    expect(ms).toBeLessThan(300)
  })

  // Con filtros, el índice HNSW devuelve menos de las pedidas: hay que completar con otras.
  it('llena la página aunque las parecidas ya estén vistas', async () => {
    await big.db.execute(sql`insert into impressions (viewer_id, image_id)
      select ${viewerId}, 'img' || g from generate_series(2001, 4970) g on conflict do nothing`)
    const { ids, repeated } = await buildFeed(big.db, { viewerId, limit: 20, exclude: [], shown: [], now: NOW })
    expect(repeated).toBe(false)
    expect(new Set(ids).size).toBe(20)
    expect(ids.every((id) => Number(id.slice(3)) > 4970)).toBe(true)
  })
})
