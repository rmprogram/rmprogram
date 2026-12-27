import { decayPopularity, schema } from '@vizora/db'
import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, insertImages } from '../testing.ts'
import { recordEvent } from './events.ts'

let t: Awaited<ReturnType<typeof createTestApp>>
let imageId: string
let viewerId: string

beforeAll(async () => { t = await createTestApp() })
afterAll(async () => { await t.close() })
beforeEach(async () => {
  ;[imageId] = await insertImages(t.db, [{ title: 'Uñas rojas', categoryId: 'unas' }]) as [string]
  const [viewer] = await t.db.insert(schema.viewers).values({}).returning()
  viewerId = viewer!.id
})

const popularity = async () =>
  (await t.db.select({ p: schema.images.popularity }).from(schema.images).where(eq(schema.images.id, imageId)))[0]!.p
const eventsOf = (id: string) => t.db.select().from(schema.events).where(eq(schema.events.viewerId, id))

describe('recordEvent', () => {
  it('guarda los puntos y los suma a la popularidad', async () => {
    await recordEvent(t.db, { viewerId, kind: 'save', imageId })
    await recordEvent(t.db, { viewerId, kind: 'download', imageId })
    expect(await popularity()).toBe(9)
    expect((await eventsOf(viewerId)).map((e) => e.points).sort()).toEqual([4, 5])
  })

  it('abrir la misma imagen dentro de una hora no suma', async () => {
    const at = (minutes: number) => new Date(Date.UTC(2026, 0, 1, 12, minutes))
    await recordEvent(t.db, { viewerId, kind: 'open', imageId, now: at(0) })
    await recordEvent(t.db, { viewerId, kind: 'open', imageId, now: at(59) })
    expect(await popularity()).toBe(1)
    await recordEvent(t.db, { viewerId, kind: 'open', imageId, now: at(61) })
    expect(await popularity()).toBe(2)
  })

  it.each(['download', 'share'] as const)('repetir %s dentro de una hora no suma', async (kind) => {
    const at = (minutes: number) => new Date(Date.UTC(2026, 0, 1, 12, minutes))
    await recordEvent(t.db, { viewerId, kind, imageId, now: at(0) })
    await recordEvent(t.db, { viewerId, kind, imageId, now: at(59) })
    expect(await popularity()).toBe(4)
    await recordEvent(t.db, { viewerId, kind, imageId, now: at(61) })
    expect(await popularity()).toBe(8)
    expect(await eventsOf(viewerId)).toHaveLength(2)
  })

  it('acepta una búsqueda sin imagen', async () => {
    await recordEvent(t.db, { viewerId, kind: 'search', categoryId: 'unas' })
    expect((await eventsOf(viewerId))[0]).toMatchObject({ points: 3, categoryId: 'unas', imageId: null })
  })

  it('la popularidad pierde la mitad en 14 días', async () => {
    await recordEvent(t.db, { viewerId, kind: 'save', imageId })
    for (let day = 1; day <= 14; day++) {
      const now = new Date(Date.UTC(2030, 0, day))
      expect(await decayPopularity(t.db, now)).toBe(true)
      // El bot puede correr varias veces el mismo día.
      expect(await decayPopularity(t.db, now)).toBe(false)
    }
    expect(await popularity()).toBeCloseTo(2.5, 6)
  })
})

describe('rutas', () => {
  it('POST /impressions guarda, actualiza la fecha e ignora lo que no existe', async () => {
    const visitor = t.visitor()
    const send = () => visitor.post('/impressions', { imageIds: [imageId, imageId, 'no-existe'] })
    expect((await send()).status).toBe(204)
    const seen = () => t.db.select().from(schema.impressions)
      .where(eq(schema.impressions.viewerId, visitor.viewerId()!))
    const [first] = await seen()
    await t.db.update(schema.impressions).set({ seenAt: new Date(0) })
    expect((await send()).status).toBe(204)
    const rows = await seen()
    expect(rows).toHaveLength(1)
    expect(rows[0]!.seenAt.getTime()).toBeGreaterThanOrEqual(first!.seenAt.getTime())
    expect((await visitor.post('/impressions', { imageIds: ['no-existe'] })).status).toBe(204)
  })

  it('POST /events suma puntos e ignora imágenes que no existen', async () => {
    const visitor = t.visitor()
    expect((await visitor.post('/events', { kind: 'share', imageId })).status).toBe(204)
    expect((await visitor.post('/events', { kind: 'open', imageId: 'no-existe' })).status).toBe(204)
    expect(await eventsOf(visitor.viewerId()!)).toHaveLength(1)
    expect(await popularity()).toBe(4)
  })

  it('POST /events no acepta guardar (eso lo hace favoritos)', async () => {
    expect((await t.visitor().post('/events', { kind: 'save', imageId })).status).toBe(400)
  })

  it('POST /feed devuelve tarjetas y respeta lo visto', async () => {
    const visitor = t.visitor()
    const first = await (await visitor.post('/feed', { limit: 1 })).json() as { items: { id: string }[]; repeated: boolean }
    expect(first.items).toHaveLength(1)
    await visitor.post('/impressions', { imageIds: [first.items[0]!.id] })
    const second = await (await visitor.post('/feed', { limit: 1 })).json() as typeof first
    expect(second.items[0]!.id).not.toBe(first.items[0]!.id)
  })
})
