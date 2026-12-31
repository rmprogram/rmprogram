import { schema } from '@vizora/db'
import type { AdminStats } from '@vizora/shared'
import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest'
import { createTestApp, insertImages, insertUser } from '../testing.ts'
import { recordVisit } from './visits.ts'
import { stats } from './stats.ts'

const PHONE = { 'user-agent': 'Mozilla/5.0 (Linux; Android 13; CUBOT X50) AppleWebKit/537.36 Chrome/159.0 Mobile Safari/537.36' }
const ROBOTS = ['', 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)', 'Mozilla/5.0 (X11) HeadlessChrome/159.0 Safari/537.36']
const { visits, viewers, searches, events } = schema

let t: Awaited<ReturnType<typeof createTestApp>>
let ids: string[]
beforeAll(async () => {
  t = await createTestApp()
  ids = await insertImages(t.db, [
    { title: 'Moto roja', categoryId: 'motos' }, { title: 'Ramo azul', categoryId: 'flores' },
    { title: 'Escondida', categoryId: 'moda', status: 'hidden' },
  ])
})
afterAll(() => t.close())
beforeEach(async () => { await t.db.delete(viewers); await t.db.delete(schema.user) })

const enter = (person: ReturnType<typeof t.visitor>, from = 'web', headers: Record<string, string> = PHONE) =>
  person.post('/visits', { from }, headers)
const at = (iso: string) => new Date(iso)
const panel = { get db() { return t.db }, get storage() { return t.storage }, secret: 'x' }
const read = (now?: Date, zone = 'UTC') => stats(panel, { zone, now })

test('entrar cuenta a la persona una vez y volver enseguida es la misma visita', async () => {
  const [ana, luis] = [t.visitor(), t.visitor()]
  expect((await enter(ana)).status).toBe(204)
  await enter(ana)
  await enter(luis, 'app')
  expect(await read()).toMatchObject({ totals: { today: { people: 2, visits: 2 }, all: { people: 2, visits: 2 } }, app: 1 })
  expect((await ana.post('/visits', { from: 'otro' }, PHONE)).status).toBe(400)
})

test('volver después de media hora es otra visita de la misma persona', async () => {
  const viewerId = crypto.randomUUID()
  for (const time of ['10:00', '10:29', '10:58', '11:28']) {
    await recordVisit(t.db, { viewerId, source: 'web', now: at(`2026-12-20T${time}:00Z`) })
  }
  expect((await read(at('2026-12-20T12:00:00Z'))).totals.today).toEqual({ people: 1, visits: 2 })
})

test('dos pestañas a la vez no duplican la visita', async () => {
  const viewerId = crypto.randomUUID()
  await Promise.all(Array.from({ length: 6 }, () => recordVisit(t.db, { viewerId, source: 'web' })))
  expect(await t.db.select().from(visits)).toHaveLength(1)
})

test('los robots no cuentan y un teléfono Cubot sí', async () => {
  for (const agent of ROBOTS) expect((await enter(t.visitor(), 'web', { 'user-agent': agent })).status).toBe(204)
  expect(await t.db.select().from(viewers)).toHaveLength(0)
  await enter(t.visitor())
  expect((await read()).totals.all.people).toBe(1)
})

test('las entradas y lo que hace el dueño no cuentan, tampoco lo de antes de abrir su cuenta', async () => {
  const owner = await insertUser(t.db, 'owner')
  const guest = t.visitor()
  await enter(guest)
  await guest.get('/search?q=motos', PHONE)
  expect((await read()).totals.all.people).toBe(1)
  await t.as(owner).get('/me', { 'x-viewer-id': guest.viewerId()! })
  await enter(t.as(owner))
  expect(await read()).toMatchObject({ since: null, totals: { all: { people: 0, visits: 0 } }, searches: [] })
})

test('los días se cuentan con la hora del dueño y salen también los vacíos', async () => {
  const [a, b] = [crypto.randomUUID(), crypto.randomUUID()]
  await recordVisit(t.db, { viewerId: b, source: 'web', now: at('2026-10-01T15:00:00Z') })
  await recordVisit(t.db, { viewerId: a, source: 'web', now: at('2026-12-20T03:00:00Z') }) // 19 de diciembre, 22:00 en Guayaquil
  await recordVisit(t.db, { viewerId: a, source: 'web', now: at('2026-12-20T15:00:00Z') })
  await recordVisit(t.db, { viewerId: b, source: 'web', now: at('2026-12-20T15:00:00Z') })
  const now = at('2026-12-21T02:00:00Z') // Todavía 20 de diciembre allá
  const local = await read(now, 'America/Guayaquil')
  expect(local.days).toHaveLength(30)
  expect(local.days.slice(-3)).toEqual([
    { day: '2026-12-18', people: 0, visits: 0 }, { day: '2026-12-19', people: 1, visits: 1 }, { day: '2026-12-20', people: 2, visits: 2 },
  ])
  expect(local.totals).toEqual({
    today: { people: 2, visits: 2 }, week: { people: 2, visits: 3 }, month: { people: 2, visits: 3 }, all: { people: 2, visits: 4 },
  })
  expect(local.since).toBe('2026-10-01T15:00:00.000Z')
  const other = await read(now, 'Marte/Olimpo')
  expect(other.zone).toBe('UTC')
  expect(other.totals.today.people).toBe(0)
})

test('resume lo que hizo la gente en 30 días, sin lo de quien no cuenta como visita', async () => {
  const [ana, luis, robot] = [t.visitor(), t.visitor(), t.visitor()]
  await enter(ana)
  await enter(luis)
  for (const person of [ana, luis, robot]) {
    await person.post('/events', { kind: 'open', imageId: ids[0] })
    await person.get('/search?q=Tigres')
  }
  await ana.get('/search?q=tigres')
  await ana.post('/events', { kind: 'download', imageId: ids[1] })
  await t.db.insert(events).values({ viewerId: ana.viewerId()!, kind: 'open', imageId: ids[2]!, points: 1 })
  await t.db.insert(searches).values({
    viewerId: ana.viewerId()!, query: 'viejo', normalized: 'viejo', results: 3, createdAt: new Date(Date.now() - 40 * 86_400_000),
  })
  const person = await insertUser(t.db)
  await enter(t.as(person))
  await insertUser(t.db)

  const found = await read()
  expect(found.actions).toEqual({ open: 3, download: 1, share: 0, save: 0, search: 3, accounts: 1 })
  expect(found.searches).toEqual([{ query: 'tigres', people: 2, results: 0 }])
  expect(found.images.map(({ title, total }) => [title, total])).toEqual([['Moto roja', 2], ['Ramo azul', 1]])
  expect(found.images[0]!.thumb).toContain('w320/')
})

test('el panel la pide con la zona horaria del dueño', async () => {
  const response = await t.as(await insertUser(t.db, 'owner')).get('/admin/stats?zona=America/Guayaquil')
  expect(response.status).toBe(200)
  expect((await response.json() as AdminStats).zone).toBe('America/Guayaquil')
})
