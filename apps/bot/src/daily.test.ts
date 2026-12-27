import { createFakeAi, type AiProvider } from '@vizora/ai'
import { schema, updateSettings } from '@vizora/db'
import { afterAll, beforeEach, expect, test, vi } from 'vitest'
import { runDaily, runLoad } from './daily.ts'
import { createJob } from './pipeline.ts'
import { createTestBot } from './testing.ts'

const t = await createTestBot()
afterAll(() => t.close())
beforeEach(() => t.reset())

const jobs = () => t.db.select().from(schema.generationJobs)
const count = async () => (await t.db.select().from(schema.images)).length

test('la carga publica 20 repartidas en las categorías pedidas, sin mirar el límite del día', async () => {
  await updateSettings(t.db, { dailyLimitUsd: 0.01 })
  await runLoad(t.deps, { count: 20 })
  const rows = await t.db.select().from(schema.images)
  expect(rows).toHaveLength(20)
  expect(new Set(rows.map((r) => r.categoryId)).size).toBe(10)
  expect((await jobs())[0]!.status).toBe('done')
})

test('la carga respeta las categorías y el tope', async () => {
  await runLoad(t.deps, { count: 10, categories: ['autos', 'arte'], maxUsd: 0.05 })
  const rows = await t.db.select().from(schema.images)
  expect(rows).toHaveLength(4)
  expect(rows.every((r) => ['autos', 'arte'].includes(r.categoryId))).toBe(true)
})

test('una categoría que no existe se avisa', async () => {
  await expect(runLoad(t.deps, { count: 1, categories: ['nada'] })).rejects.toThrow('nada')
})

test('el día crea lo que permita el límite, hasta 40, y no repite al volver a correr', async () => {
  await updateSettings(t.db, { dailyLimitUsd: 0.05 })
  await runDaily(t.deps)
  await runDaily(t.deps)
  expect(await count()).toBe(4)
  expect(await jobs()).toHaveLength(1)
})

test('sin esperar, envía el lote y la siguiente corrida lo recoge', async () => {
  await updateSettings(t.db, { dailyLimitUsd: 0.04 })
  const fake = createFakeAi()
  let ready = false
  const ai: AiProvider = {
    ...fake,
    readBatch: async (id) => (ready ? fake.readBatch(id) : { status: 'running', results: [] }),
  }
  const deps = { ...t.deps, ai, waitForBatch: false }
  await runDaily(deps)
  expect(await count()).toBe(0)
  expect((await jobs())[0]!.status).toBe('waiting_batch')
  ready = true
  await runDaily(deps)
  expect(await count()).toBe(3)
  expect((await jobs()).map((j) => j.status)).toEqual(['budget'])
})

test('en pausa no crea un trabajo nuevo', async () => {
  await updateSettings(t.db, { botPaused: true })
  const writeIdeas = vi.spyOn(t.ai, 'writeIdeas')
  await runDaily(t.deps)
  expect(await jobs()).toHaveLength(0)
  expect(writeIdeas).not.toHaveBeenCalled()
})

test('si lo real cuesta menos que lo apartado, la carga sigue hasta completar lo pedido', async () => {
  await updateSettings(t.db, { monthlyLimitUsd: 0.1 })
  const ai: AiProvider = { ...createFakeAi(), estimateImageUsd: () => 0.0248 }
  await runLoad({ ...t.deps, ai }, { count: 6 })
  expect(await count()).toBe(6)
  expect((await jobs())[0]!.status).toBe('done')
})

test('una carga cortada que retoma el día respeta el límite del día', async () => {
  await updateSettings(t.db, { dailyLimitUsd: 0.001 })
  await createJob(t.db, { kind: 'load', requested: 3, query: 'unas' })
  await runDaily(t.deps)
  expect(await count()).toBe(0)
})
