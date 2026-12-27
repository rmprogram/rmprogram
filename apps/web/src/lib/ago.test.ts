import { expect, test } from 'vitest'
import { ago } from './ago.ts'

test('dice hace cuánto con la unidad más grande que cabe', () => {
  const now = Date.UTC(2026, 11, 27, 12)
  const before = (minutes: number) => ago(new Date(now - minutes * 60_000).toISOString(), now)
  expect(before(0)).toBe('ahora')
  expect(before(-3)).toBe('ahora')
  expect(before(5)).toBe('5 min')
  expect(before(125)).toBe('2 h')
  expect(before(3 * 1440)).toBe('3 d')
  expect(before(21 * 1440)).toBe('3 sem')
  expect(before(70 * 1440)).toBe('2 meses')
  expect(before(31 * 1440)).toBe('1 mes')
  expect(before(800 * 1440)).toBe('2 a')
})
