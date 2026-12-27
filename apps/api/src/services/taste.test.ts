import { schema } from '@vizora/db'
import { createTestDb } from '@vizora/db/testing'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { insertImages } from '../testing.ts'
import { recordEvent } from './events.ts'
import { loadTaste } from './taste.ts'

const NOW = new Date('2026-06-01T12:00:00Z')
const daysAgo = (d: number) => new Date(NOW.getTime() - d * 86_400_000)

let db: Awaited<ReturnType<typeof createTestDb>>
beforeAll(async () => { db = await createTestDb() })
afterAll(async () => { await db.close() })

async function viewer(topics: string[] = []) {
  const [row] = await db.db.insert(schema.viewers).values({ topics }).returning()
  return row!.id
}

describe('loadTaste', () => {
  it('un gusto de hace 14 días pesa la mitad', async () => {
    const [nails, food] = await insertImages(db.db, [
      { title: 'Uñas', categoryId: 'unas' }, { title: 'Sopa', categoryId: 'comida' },
    ]) as [string, string]
    const id = await viewer()
    await recordEvent(db.db, { viewerId: id, kind: 'save', imageId: nails, now: NOW })
    await recordEvent(db.db, { viewerId: id, kind: 'save', imageId: food, now: daysAgo(14) })
    const taste = await loadTaste(db.db, id, NOW)
    expect(taste.affinity.get('unas')).toBeCloseTo(1)
    expect(taste.affinity.get('comida')).toBeCloseTo(0.5)
    expect(taste.refs.get(nails)).toBeCloseTo(1)
    expect(taste.refs.get(food)).toBeCloseTo(0.5)
  })

  it('usa solo las últimas 10 imágenes y 5 búsquedas', async () => {
    const ids = await insertImages(db.db, Array.from({ length: 12 }, (_, i) => ({ title: `Gato ${i}`, categoryId: 'animales' })))
    const [beach] = await insertImages(db.db, [{ title: 'Playa dorada', categoryId: 'paisajes' }]) as [string]
    const id = await viewer()
    for (const [i, imageId] of ids.entries()) {
      await recordEvent(db.db, { viewerId: id, kind: 'save', imageId, now: daysAgo(12 - i) })
    }
    const old = ['uno', 'dos', 'tres', 'cuatro', 'cinco'].map((query) => ({ query, when: daysAgo(1) }))
    for (const { query, when } of [{ query: 'playa', when: NOW }, ...old]) {
      await db.db.insert(schema.searches).values({ viewerId: id, query, normalized: query, results: 1, createdAt: when })
    }
    const taste = await loadTaste(db.db, id, NOW)
    expect(taste.refs.has(ids[0]!)).toBe(false)
    expect(taste.refs.has(ids[11]!)).toBe(true)
    expect(taste.refs.has(beach)).toBe(true)
    expect(taste.refs.size).toBe(11)
  })

  it('los temas elegidos cuentan y pierden peso frente a acciones reales', async () => {
    const [car] = await insertImages(db.db, [{ title: 'Auto', categoryId: 'autos' }]) as [string]
    const id = await viewer(['moda'])
    expect((await loadTaste(db.db, id, NOW)).affinity.get('moda')).toBe(1)
    for (let i = 0; i < 5; i++) await recordEvent(db.db, { viewerId: id, kind: 'save', imageId: car, now: NOW })
    const taste = await loadTaste(db.db, id, NOW)
    expect(taste.affinity.get('autos')).toBe(1)
    expect(taste.affinity.get('moda')).toBeLessThan(0.15)
  })
})
