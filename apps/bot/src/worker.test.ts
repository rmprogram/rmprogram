import { createFakeAi, type AiProvider } from '@vizora/ai'
import { schema, updateSettings } from '@vizora/db'
import { afterAll, beforeEach, expect, test, vi } from 'vitest'
import { runDaily } from './daily.ts'
import { createTestBot } from './testing.ts'
import { runWorker } from './worker.ts'

const t = await createTestBot()
afterAll(() => t.close())
beforeEach(() => t.reset())

test('recoge un lote diario apenas está listo, también con el bot en pausa', async () => {
  await updateSettings(t.db, { dailyLimitUsd: 0.04 })
  const fake = createFakeAi()
  let ready = false
  const ai: AiProvider = { ...fake, readBatch: async (id) => (ready ? fake.readBatch(id) : { status: 'running', results: [] }) }
  const deps = { ...t.deps, ai, waitForBatch: false }
  await runDaily(deps)
  await updateSettings(t.db, { botPaused: true })
  const stop = new AbortController()
  const worker = runWorker(deps, { signal: stop.signal, everyMs: 5 })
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

test('un corte de la base no apaga el proceso', async () => {
  const stop = new AbortController()
  const log = vi.fn()
  const select = vi.spyOn(t.db, 'select').mockImplementationOnce(() => { throw new Error('sin conexión') })
  const worker = runWorker({ ...t.deps, log }, { signal: stop.signal, everyMs: 5 })
  await vi.waitFor(() => expect(select.mock.calls.length).toBeGreaterThan(2))
  stop.abort()
  await worker
  expect(log).toHaveBeenCalledWith('Error del bot: sin conexión')
  select.mockRestore()
})
