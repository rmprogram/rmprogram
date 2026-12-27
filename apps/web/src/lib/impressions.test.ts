import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { RequestError } from './http.ts'
import { createImpressions } from './impressions.ts'

const offline = () => new RequestError(0, 'sin-conexion', 'No hay conexión.')

beforeEach(() => { vi.useFakeTimers() })
afterEach(() => { vi.useRealTimers() })

test('una tarjeta cuenta solo tras 1 segundo visible', async () => {
  const send = vi.fn(async () => {})
  const seen = createImpressions(send)
  seen.enter('a')
  vi.advanceTimersByTime(900)
  seen.leave('a')
  seen.enter('b')
  vi.advanceTimersByTime(1000)
  await seen.flush()
  expect(send).toHaveBeenCalledExactlyOnceWith(['b'], false)
})

test('agrupa las vistas y no repite las ya enviadas', async () => {
  const send = vi.fn(async () => {})
  const seen = createImpressions(send)
  for (const id of ['a', 'b', 'c']) seen.enter(id)
  await vi.advanceTimersByTimeAsync(10_000)
  expect(send).toHaveBeenCalledExactlyOnceWith(['a', 'b', 'c'], false)
  seen.leave('a')
  seen.enter('a')
  await vi.advanceTimersByTimeAsync(10_000)
  expect(send).toHaveBeenCalledTimes(1)
})

test('manda como mucho 100 por envío', async () => {
  const send = vi.fn(async (_ids: string[]) => {})
  const seen = createImpressions(send)
  for (let i = 0; i < 130; i++) seen.enter(String(i))
  vi.advanceTimersByTime(1000)
  await seen.flush()
  expect(send.mock.calls.map(([ids]) => ids.length)).toEqual([100, 30])
})

test('sin conexión las conserva para el siguiente envío', async () => {
  const send = vi.fn<(ids: string[]) => Promise<void>>().mockRejectedValueOnce(offline()).mockResolvedValue()
  const seen = createImpressions(send)
  seen.enter('a')
  vi.advanceTimersByTime(1000)
  await seen.flush()
  await seen.flush()
  expect(send.mock.calls.map(([ids]) => ids)).toEqual([['a'], ['a']])
})

test('si el servidor las rechaza no insiste', async () => {
  const send = vi.fn<(ids: string[]) => Promise<void>>().mockRejectedValue(new RequestError(500, 'error', 'Algo falló.'))
  const seen = createImpressions(send)
  seen.enter('a')
  vi.advanceTimersByTime(1000)
  await seen.flush()
  await seen.flush()
  expect(send).toHaveBeenCalledTimes(1)
})

test('tras mucho tiempo sin conexión guarda solo las 500 más recientes', async () => {
  const send = vi.fn<(ids: string[]) => Promise<void>>().mockRejectedValue(offline())
  const seen = createImpressions(send)
  for (let i = 0; i < 620; i++) seen.enter(String(i))
  vi.advanceTimersByTime(1000)
  await seen.flush()
  send.mockReset().mockResolvedValue()
  await seen.flush()
  const sent = send.mock.calls.flatMap(([ids]) => ids)
  expect(sent).toHaveLength(500)
  expect(sent.at(-1)).toBe('619')
})

test('al ocultar la página no cuenta lo que estaba a medias y avisa que el envío debe sobrevivir', async () => {
  const send = vi.fn(async () => {})
  const seen = createImpressions(send)
  seen.enter('a')
  vi.advanceTimersByTime(1000)
  seen.enter('b')
  await seen.leaving()
  vi.advanceTimersByTime(5000)
  await seen.flush()
  expect(send).toHaveBeenCalledExactlyOnceWith(['a'], true)
})
