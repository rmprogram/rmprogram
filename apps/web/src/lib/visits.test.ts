import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { createVisits } from './visits.ts'

beforeEach(() => { vi.useFakeTimers() })
afterEach(() => { vi.useRealTimers() })
const MINUTE = 60_000

test('avisa al entrar y no se repite por cambiar de pestaña un momento', async () => {
  const send = vi.fn(async () => {})
  const visits = createVisits(send, () => true)
  visits.start()
  await vi.advanceTimersByTimeAsync(2 * MINUTE)
  await visits.here()
  expect(send).toHaveBeenCalledTimes(1)
})

test('sigue avisando mientras se mira y calla en segundo plano', async () => {
  let visible = true
  const send = vi.fn(async () => {})
  const visits = createVisits(send, () => visible)
  visits.start()
  await vi.advanceTimersByTimeAsync(25 * MINUTE)
  expect(send).toHaveBeenCalledTimes(3)
  visible = false
  await vi.advanceTimersByTimeAsync(60 * MINUTE)
  expect(send).toHaveBeenCalledTimes(3)
  visible = true
  await visits.here()
  expect(send).toHaveBeenCalledTimes(4)
})

test('si falla no molesta y lo intenta al volver', async () => {
  const send = vi.fn(async () => {}).mockRejectedValueOnce(new Error('sin red'))
  const visits = createVisits(send, () => true)
  await visits.here()
  await visits.here()
  expect(send).toHaveBeenCalledTimes(2)
})
