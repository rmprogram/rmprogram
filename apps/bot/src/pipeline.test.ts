import { AiError, createFakeAi, embeddingText, type AiProvider, type Idea } from '@vizora/ai'
import { getSpend, reserveSpend, schema, updateSettings } from '@vizora/db'
import { eq } from 'drizzle-orm'
import { afterAll, beforeEach, expect, test, vi } from 'vitest'
import { createJob, runJob } from './pipeline.ts'
import { createTestBot, idea } from './testing.ts'

const base = createFakeAi()
const t = await createTestBot(base)
afterAll(() => t.close())
beforeEach(() => t.reset())

/** El generador de mentira, con vigilancia y los cambios que pida cada prueba. */
function spyAi(override: Partial<AiProvider> = {}) {
  const fake = createFakeAi()
  const ai: AiProvider = { ...fake, ...override }
  const generate = vi.spyOn(ai, 'generate')
  const submitBatch = vi.spyOn(ai, 'submitBatch')
  return { ai, generate, submitBatch }
}
const scripted = (...ideas: Idea[]): AiProvider['writeIdeas'] => {
  const queue = [...ideas]
  return async ({ count }) => ({ ideas: queue.splice(0, count), costUsd: 0 })
}
const job = (input: Partial<Parameters<typeof createJob>[1]> = {}) =>
  createJob(t.db, { kind: 'load', requested: 2, query: 'unas', ...input })
const read = async (id: string) => (await t.db.select().from(schema.generationJobs).where(eq(schema.generationJobs.id, id)))[0]!
const items = () => t.db.select().from(schema.generationItems)
const published = () => t.db.select().from(schema.images)
const spends = () => t.db.select().from(schema.spend)

test('una carga en lote publica lo pedido y anota el costo real', async () => {
  const id = await job({ requested: 3 })
  await runJob(t.deps, id)
  expect((await read(id)).status).toBe('done')
  expect(await published()).toHaveLength(3)
  expect((await getSpend(t.db)).monthUsd).toBeCloseTo(3 * 0.0124, 6)
})

test('una búsqueda se crea al momento', async () => {
  const { ai, generate, submitBatch } = spyAi()
  const id = await job({ kind: 'search', query: 'faros antiguos' })
  await runJob({ ...t.deps, ai }, id)
  expect((await read(id)).status).toBe('done')
  expect(generate).toHaveBeenCalledTimes(2)
  expect(submitBatch).not.toHaveBeenCalled()
  expect((await getSpend(t.db)).monthUsd).toBeCloseTo(2 * 0.0247, 6)
})

test('una idea demasiado parecida a una imagen existente se descarta', async () => {
  const repeated = idea('Faro rojo sobre rocas')
  const fresh = idea('Cactus enano en maceta')
  const { vectors } = await base.embed([embeddingText({ ...repeated, category: 'Uñas' })])
  await t.db.insert(schema.images).values({
    id: 'ya', categoryId: 'unas', title: repeated.title, description: '', alt: '', prompt: '', shape: 'square',
    width: 1, height: 1, color: '#000000', embedding: vectors[0]!, model: 'x',
  })
  const { ai } = spyAi({ writeIdeas: scripted(repeated, fresh) })
  await runJob({ ...t.deps, ai }, await job({ requested: 1 }))
  expect((await published()).map((i) => i.title).sort()).toEqual([fresh.title, repeated.title].sort())
})

test('una idea no permitida no se publica ni cuesta imagen', async () => {
  const { ai, generate, submitBatch } = spyAi({ writeIdeas: scripted(idea('Persona desnuda')) })
  const id = await job({ kind: 'search', query: 'playa', requested: 1 })
  await runJob({ ...t.deps, ai }, id)
  expect((await read(id)).status).toBe('rejected')
  expect(generate).not.toHaveBeenCalled()
  expect(submitBatch).not.toHaveBeenCalled()
  expect(await published()).toHaveLength(0)
  expect((await getSpend(t.db)).monthUsd).toBe(0)
})

test('una búsqueda indebida no escribe ni crea nada', async () => {
  const { ai, generate } = spyAi()
  const writeIdeas = vi.spyOn(ai, 'writeIdeas')
  const id = await job({ kind: 'search', query: 'armas' })
  await runJob({ ...t.deps, ai }, id)
  expect((await read(id)).status).toBe('rejected')
  expect(writeIdeas).not.toHaveBeenCalled()
  expect(generate).not.toHaveBeenCalled()
})

test.each(['search', 'load'] as const)('una imagen no permitida (%s) se paga pero no se publica', async (kind) => {
  const { ai } = spyAi({ moderate: async ({ image }) => ({ allowed: !image }) })
  const id = await job({ kind, requested: 1, query: kind === 'load' ? 'unas' : 'playa' })
  await runJob({ ...t.deps, ai }, id)
  expect((await read(id)).status).toBe('rejected')
  expect(await published()).toHaveLength(0)
  expect(await spends()).toMatchObject([{ status: 'settled', amountUsd: kind === 'load' ? 0.0124 : 0.0247 }])
})

test.each(['search', 'load'] as const)('sin saldo (%s) termina en budget sin pedir imágenes', async (kind) => {
  await updateSettings(t.db, { monthlyLimitUsd: 0.001 })
  const { ai, generate, submitBatch } = spyAi()
  const id = await job({ kind, query: kind === 'load' ? 'unas' : 'playa' })
  await runJob({ ...t.deps, ai }, id)
  expect((await read(id)).status).toBe('budget')
  expect(generate).not.toHaveBeenCalled()
  expect(submitBatch).not.toHaveBeenCalled()
})

test('en lote manda solo las que entran en el límite', async () => {
  await updateSettings(t.db, { monthlyLimitUsd: 0.04 })
  const { ai, submitBatch } = spyAi()
  const id = await job({ requested: 6 })
  await runJob({ ...t.deps, ai }, id)
  expect(submitBatch.mock.calls[0]![0]).toHaveLength(3)
  expect((await read(id)).status).toBe('budget')
  expect(await published()).toHaveLength(3)
  expect((await getSpend(t.db)).monthUsd).toBeLessThanOrEqual(0.04)
})

test('si el límite baja mientras trabaja, deja de pedir', async () => {
  const fake = createFakeAi()
  const { ai, generate } = spyAi({
    generate: async (input) => {
      await updateSettings(t.db, { monthlyLimitUsd: 0.03 })
      return fake.generate(input)
    },
  })
  const id = await job({ kind: 'search', query: 'playa' })
  await runJob({ ...t.deps, ai }, id)
  expect(generate).toHaveBeenCalledTimes(1)
  expect((await read(id)).status).toBe('done')
  expect(await published()).toHaveLength(1)
})

test('el tope de la corrida también frena', async () => {
  const id = await job({ requested: 5 })
  await runJob({ ...t.deps, cap: { maxUsd: 0.025, spentUsd: 0 } }, id)
  expect(await published()).toHaveLength(2)
  expect((await read(id)).status).toBe('budget')
})

test('con el bot en pausa no se crea nada', async () => {
  await updateSettings(t.db, { botPaused: true })
  const { ai, generate, submitBatch } = spyAi()
  const writeIdeas = vi.spyOn(ai, 'writeIdeas')
  const id = await job()
  await runJob({ ...t.deps, ai }, id)
  expect((await read(id)).status).toBe('pending')
  for (const spy of [writeIdeas, generate, submitBatch]) expect(spy).not.toHaveBeenCalled()
})

test('una imagen que falla se intenta 3 veces y libera lo apartado', async () => {
  const { ai, generate } = spyAi({ generate: async () => { throw new AiError('se cayó') } })
  const id = await job({ kind: 'search', query: 'playa', requested: 1 })
  await runJob({ ...t.deps, ai }, id)
  expect(generate).toHaveBeenCalledTimes(3)
  expect((await read(id)).status).toBe('failed')
  expect((await items())[0]).toMatchObject({ status: 'failed', attempts: 3 })
  expect((await getSpend(t.db)).monthUsd).toBe(0)
})

test('si no se sabe si se cobró, se cuenta como gastado', async () => {
  const { ai } = spyAi({ generate: async () => { throw new AiError('tiempo agotado', { charge: 'unknown' }) } })
  await runJob({ ...t.deps, ai }, await job({ kind: 'search', query: 'playa', requested: 1 }))
  expect((await getSpend(t.db)).monthUsd).toBeCloseTo(3 * 0.0247, 6)
})

test('un lote que falla libera todo y se reintenta hasta 3 veces', async () => {
  const { ai, submitBatch } = spyAi({ readBatch: async () => ({ status: 'failed', results: [] }) })
  const id = await job()
  await runJob({ ...t.deps, ai }, id)
  expect(submitBatch).toHaveBeenCalledTimes(3)
  expect((await read(id)).status).toBe('failed')
  expect((await getSpend(t.db)).monthUsd).toBe(0)
})

test('lo que no sale de un lote caducado se libera', async () => {
  const fake = createFakeAi()
  const { ai } = spyAi({
    submitBatch: fake.submitBatch,
    readBatch: async (batchId) => {
      const { results } = await fake.readBatch(batchId)
      return { status: 'done', results: results.slice(0, 1) }
    },
  })
  await updateSettings(t.db, { monthlyLimitUsd: 0.025 })
  await runJob({ ...t.deps, ai }, await job())
  expect(await published()).toHaveLength(2)
  expect((await getSpend(t.db)).monthUsd).toBeCloseTo(2 * 0.0124, 6)
})

test('un trabajo abandonado se retoma sin volver a pagar lo ya guardado', async () => {
  const { ai, generate } = spyAi()
  const id = await job({ kind: 'search', query: 'playa' })
  let calls = 0
  const fake = createFakeAi()
  const stop = new AbortController()
  const first: AiProvider = { ...fake, generate: async (input) => { calls++; stop.abort(); return fake.generate(input) } }
  await runJob({ ...t.deps, ai: first, signal: stop.signal }, id)
  expect(calls).toBe(1)
  expect(await published()).toHaveLength(1)

  // Como si el proceso hubiera muerto con la segunda ya apartada.
  const reservation = await reserveSpend(t.db, { kind: 'image', amountUsd: 0.0247, jobId: id })
  const pending = (await items()).find((i) => i.status === 'pending')!
  await t.db.update(schema.generationItems).set({ spendId: reservation!.id, attempts: 1 }).where(eq(schema.generationItems.id, pending.id))
  await t.db.update(schema.generationJobs).set({ status: 'running', updatedAt: new Date(Date.now() - 11 * 60_000) })

  await runJob({ ...t.deps, ai }, id)
  expect(generate).toHaveBeenCalledTimes(1)
  expect(await published()).toHaveLength(2)
  expect((await read(id)).status).toBe('done')
  const rows = await spends()
  expect(rows.filter((r) => r.status === 'reserved')).toHaveLength(0)
  // La guardada, la que quedó en duda y la nueva.
  expect((await getSpend(t.db)).monthUsd).toBeCloseTo(3 * 0.0247, 6)
})

test('dos procesos no ejecutan el mismo trabajo a la vez', async () => {
  const { ai, generate } = spyAi()
  const id = await job({ kind: 'search', query: 'playa' })
  await Promise.all([runJob({ ...t.deps, ai }, id), runJob({ ...t.deps, ai }, id)])
  expect(generate).toHaveBeenCalledTimes(2)
  expect(await published()).toHaveLength(2)
})
