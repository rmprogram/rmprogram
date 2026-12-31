import { expect, test } from 'vitest'
import { dayAt, dayLabel, niceTop } from './day-chart.ts'

test('el tope del gráfico es un número redondo que deja ver los días chicos', () => {
  expect([0, 1, 5, 6, 10, 11, 23, 101, 640].map(niceTop)).toEqual([5, 5, 5, 6, 10, 15, 30, 150, 800])
})

test('la posición del dedo da un día, también en los bordes', () => {
  expect([-10, 0, 99, 100, 299, 500].map((x) => dayAt(x, 300, 30))).toEqual([0, 0, 9, 10, 29, 29])
})

test('el día no cambia con la zona horaria de quien mira', () => {
  expect(dayLabel('2026-12-31')).toBe('31 dic')
})
