import { createFakeAi, type AiProvider } from '@vizora/ai'
import { getSpend, reserveSpend, schema, updateSettings } from '@vizora/db'
import { createTestDb } from '@vizora/db/testing'
import { afterAll, beforeEach, expect, test } from 'vitest'
import { queryVector } from './query-vector.ts'

const t = await createTestDb()
afterAll(() => t.close())
beforeEach(async () => { await t.db.delete(schema.spend); await t.db.delete(schema.settings) })

const paidAi = (): AiProvider => {
  const fake = createFakeAi()
  return { ...fake, name: 'openai', embed: async (texts) => ({ ...await fake.embed(texts), costUsd: 0.0000002 }) }
}

test('entiende la búsqueda aunque el bot ya haya gastado lo del día', async () => {
  await updateSettings(t.db, { dailyLimitUsd: 0.1, monthlyLimitUsd: 5 })
  await reserveSpend(t.db, { kind: 'image', amountUsd: 0.1 })
  expect(await queryVector(t.db, paidAi(), 'pan')).not.toBeNull()
})

test('nunca pasa del límite total', async () => {
  await updateSettings(t.db, { dailyLimitUsd: 0.1, monthlyLimitUsd: 0.1 })
  await reserveSpend(t.db, { kind: 'image', amountUsd: 0.1 })
  expect(await queryVector(t.db, paidAi(), 'pan')).toBeNull()
  expect((await getSpend(t.db)).countedUsd).toBeCloseTo(0.1, 6)
})
