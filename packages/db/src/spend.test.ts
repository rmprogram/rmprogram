import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest'
import { spend } from './schema.ts'
import { getSettings, updateSettings } from './settings.ts'
import { getSpend, releaseSpend, reserveSpend, settleSpend } from './spend.ts'
import { createTestDb } from './testing.ts'

let t: Awaited<ReturnType<typeof createTestDb>>
beforeAll(async () => { t = await createTestDb() })
afterAll(() => t.close())
beforeEach(async () => {
  await t.db.delete(spend)
  await updateSettings(t.db, { monthlyLimitUsd: 5, dailyLimitUsd: 100, botPaused: false, trial: false })
})

const spent = (amountUsd: number) => t.db.insert(spend).values({ kind: 'image', status: 'settled', amountUsd })
const image = (amountUsd: number, extra = {}) => reserveSpend(t.db, { kind: 'image', amountUsd, ...extra })

test('la prueba arranca con 5 USD al mes', async () => {
  expect((await getSettings(t.db)).monthlyLimitUsd).toBe(5)
})

test('acepta lo que cabe en el límite del mes y rechaza lo que se pasa', async () => {
  await spent(4.99)
  expect(await image(0.02)).toBeNull()
  expect(await image(0.01)).not.toBeNull()
  expect(await image(0.000001)).toBeNull()
})

test('diez reservas a la vez con saldo para una dejan pasar una', async () => {
  await spent(4.95)
  const results = await Promise.all(Array.from({ length: 10 }, () => image(0.03)))
  expect(results.filter(Boolean)).toHaveLength(1)
})

test('liberar devuelve el saldo y confirmar guarda el costo real', async () => {
  const a = await image(3)
  await releaseSpend(t.db, a!.id)
  expect((await getSpend(t.db)).monthUsd).toBe(0)
  const b = await image(3)
  await settleSpend(t.db, b!.id, 0.0247)
  expect((await getSpend(t.db)).monthUsd).toBeCloseTo(0.0247, 6)
})

test('lo ya confirmado no se puede liberar', async () => {
  const a = await image(1)
  await settleSpend(t.db, a!.id, 1)
  await releaseSpend(t.db, a!.id)
  expect((await getSpend(t.db)).monthUsd).toBe(1)
})

test('una carga manual salta el límite del día y nunca el del mes', async () => {
  await updateSettings(t.db, { dailyLimitUsd: 0.65 })
  await spent(0.65)
  expect(await image(0.01)).toBeNull()
  expect(await image(0.01, { ignoreDaily: true })).not.toBeNull()
  expect(await image(5, { ignoreDaily: true })).toBeNull()
})

test('el gasto de meses anteriores no cuenta', async () => {
  await t.db.insert(spend).values({ kind: 'image', status: 'settled', amountUsd: 5, createdAt: new Date('2020-01-15') })
  expect(await image(0.01)).not.toBeNull()
})

test('en la prueba el límite es el total: un mes nuevo no lo renueva', async () => {
  const before = new Date(Date.now() - 40 * 86_400_000)
  await t.db.insert(spend).values({ kind: 'image', status: 'settled', amountUsd: 4.99, createdAt: before })
  await updateSettings(t.db, { trial: true })
  expect(await image(0.02)).toBeNull()
  expect((await getSpend(t.db)).countedUsd).toBeCloseTo(4.99, 6)
  await updateSettings(t.db, { trial: false })
  expect(await image(0.02)).not.toBeNull()
  expect((await getSpend(t.db)).countedUsd).toBeCloseTo(0.02, 6)
})
