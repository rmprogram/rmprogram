import { schema } from '@vizora/db'
import { createTestDb } from '@vizora/db/testing'
import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, expect, test } from 'vitest'
import { insertImages, insertUser } from '../testing.ts'
import { ensureViewer, resolveViewer } from './viewer.ts'

const { events, impressions, searches, reports, viewers } = schema
let t: Awaited<ReturnType<typeof createTestDb>>
let ids: string[]
beforeAll(async () => {
  t = await createTestDb()
  ids = await insertImages(t.db, [{ title: 'Uno', categoryId: 'autos' }, { title: 'Dos', categoryId: 'moda' }])
})
afterAll(() => t.close())

async function visitorWithHistory(topics: string[]) {
  const { id } = await resolveViewer(t.db, {})
  await ensureViewer(t.db, id)
  await t.db.update(viewers).set({ topics }).where(eq(viewers.id, id))
  await t.db.insert(events).values({ viewerId: id, kind: 'open', imageId: ids[0]!, points: 1 })
  await t.db.insert(impressions).values(ids.map((imageId) => ({ viewerId: id, imageId })))
  await t.db.insert(searches).values({ viewerId: id, query: 'autos', normalized: 'autos', results: 1 })
  await t.db.insert(reports).values({ viewerId: id, imageId: ids[0]!, reason: 'otra' })
  return id
}

async function history(viewerId: string) {
  const count = async (table: typeof events | typeof impressions | typeof searches | typeof reports) =>
    (await t.db.select().from(table).where(eq(table.viewerId, viewerId))).length
  const [row] = await t.db.select().from(viewers).where(eq(viewers.id, viewerId))
  return {
    events: await count(events), impressions: await count(impressions),
    searches: await count(searches), reports: await count(reports), topics: row?.topics,
  }
}

test('pasa todo a la cuenta y borra al visitante', async () => {
  const user = await insertUser(t.db)
  const visitor = await visitorWithHistory(['autos'])
  const own = await resolveViewer(t.db, { headerId: visitor, userId: user.id })
  expect(own.id).not.toBe(visitor)
  expect(await history(own.id)).toEqual({ events: 1, impressions: 2, searches: 1, reports: 1, topics: ['autos'] })
  expect(await t.db.select().from(viewers).where(eq(viewers.id, visitor))).toEqual([])
})

test('las visitas de antes de entrar quedan en la cuenta', async () => {
  const user = await insertUser(t.db)
  const visitor = await visitorWithHistory([])
  await t.db.insert(schema.visits).values({ viewerId: visitor, source: 'web' })
  const own = await resolveViewer(t.db, { headerId: visitor, userId: user.id })
  expect(await t.db.select().from(schema.visits).where(eq(schema.visits.viewerId, own.id))).toHaveLength(1)
})

test('en una cuenta con historial suma sin duplicar vistas ni reportes y conserva sus temas', async () => {
  const user = await insertUser(t.db)
  const first = await resolveViewer(t.db, { headerId: await visitorWithHistory(['moda']), userId: user.id })
  const second = await resolveViewer(t.db, { headerId: await visitorWithHistory(['autos']), userId: user.id })
  expect(second.id).toBe(first.id)
  expect(await history(first.id)).toEqual({ events: 2, impressions: 2, searches: 2, reports: 1, topics: ['moda'] })
})

test('peticiones a la vez no fallan ni duplican', async () => {
  for (let round = 0; round < 3; round++) {
    const user = await insertUser(t.db)
    const visitor = await visitorWithHistory(['autos'])
    const all = await Promise.all(Array.from({ length: 6 }, () => resolveViewer(t.db, { headerId: visitor, userId: user.id })))
    expect(new Set(all.map((v) => v.id)).size).toBe(1)
    expect(await history(all[0]!.id)).toEqual({ events: 1, impressions: 2, searches: 1, reports: 1, topics: ['autos'] })
  }
})

test('dos visitantes distintos uniéndose a la vez a la misma cuenta', async () => {
  const user = await insertUser(t.db)
  const visitors = [await visitorWithHistory([]), await visitorWithHistory([])]
  const [a, b] = await Promise.all(visitors.map((headerId) => resolveViewer(t.db, { headerId, userId: user.id })))
  expect(a!.id).toBe(b!.id)
  expect(await history(a!.id)).toMatchObject({ events: 2, impressions: 2, reports: 1 })
})

test('con sesión nunca toma el visitante de otra cuenta', async () => {
  const [mine, other] = [await insertUser(t.db), await insertUser(t.db)]
  const theirs = await resolveViewer(t.db, { headerId: await visitorWithHistory(['moda']), userId: other.id })
  const own = await resolveViewer(t.db, { headerId: theirs.id, userId: mine.id })
  expect(own.id).not.toBe(theirs.id)
  expect(await history(own.id)).toMatchObject({ events: 0, topics: [] })
  expect(await history(theirs.id)).toMatchObject({ events: 1, topics: ['moda'] })
})
