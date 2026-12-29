import { createFakeAi, type AiProvider } from '@vizora/ai'
import { schema, updateSettings } from '@vizora/db'
import { eq } from 'drizzle-orm'
import { afterAll, beforeEach, expect, test, vi } from 'vitest'
import { runDaily } from './daily.ts'
import { createJob } from './pipeline.ts'
import { createTestBot } from './testing.ts'
import { claimSearchJob, runWorker } from './worker.ts'

const t = await createTestBot()
afterAll(() => t.close())
beforeEach(() => t.reset())

const set = (id: string, values: Partial<typeof schema.generationJobs.$inferInsert>) =>
  t.db.update(schema.generationJobs).set(values).where(eq(schema.generationJobs.id, id))

test('toma solo búsquedas pendientes o abandonadas, una vez cada una', async () => {
  await createJob(t.db, { kind: 'load', requested: 1 })
  const fresh = await createJob(t.db, { kind: 'search', requested: 2, query: 'playa' })
  const busy = await createJob(t.db, { kind: 'search', requested: 2, query: 'playa' })
  const abandoned = await createJob(t.db, { kind: 'search', requested: 2, query: 'playa' })
  await set(busy, { status: 'running' })
  await set(abandoned, { status: 'running', updatedAt: new Date(Date.now() - 11 * 60_000) })
  const taken = await Promise.all([claimSearchJob(t.db), claimSearchJob(t.db), claimSearchJob(t.db)])
  expect(taken.filter(Boolean).sort()).toEqual([fresh, abandoned].sort())
})

test('atiende lo que llega y se detiene con la señal', async () => {
  const id = await createJob(t.db, { kind: 'search', requested: 2, query: 'faros antiguos' })
  const stop = new AbortController()
  const running = runWorker(t.deps, { signal: stop.signal, idleMs: 10 })
  await expect.poll(async () => (await t.db.select().from(schema.generationJobs).where(eq(schema.generationJobs.id, id)))[0]!.status, { timeout: 15_000 }).toBe('done')
  stop.abort()
  await running
})

test('publica un lote diario apenas está listo, también con el bot en pausa', async () => {
  await updateSettings(t.db, { dailyLimitUsd: 0.04 })
  const fake = createFakeAi()
  let ready = false
  const ai: AiProvider = { ...fake, readBatch: async (id) => (ready ? fake.readBatch(id) : { status: 'running', results: [] }) }
  const deps = { ...t.deps, ai, waitForBatch: false }
  await runDaily(deps)
  await updateSettings(t.db, { botPaused: true })
  const stop = new AbortController()
  const worker = runWorker(deps, { signal: stop.signal, idleMs: 5, collectMs: 5 })
  try {
    await new Promise((done) => setTimeout(done, 60))
    expect(await t.db.select().from(schema.images)).toHaveLength(0)
    ready = true
    await vi.waitFor(async () => expect(await t.db.select().from(schema.images)).toHaveLength(3), { timeout: 5000 })
  } finally {
    stop.abort()
    await worker
  }
})
