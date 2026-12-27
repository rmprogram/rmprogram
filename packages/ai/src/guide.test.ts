import { CATEGORIES } from '@vizora/shared'
import { expect, test } from 'vitest'
import { seeded } from './fake-art.ts'
import { briefFor, GUIDES } from './guide.ts'

test('todas las categorías de arranque tienen guía', () => {
  expect(Object.keys(GUIDES).sort()).toEqual(CATEGORIES.map((c) => c.id).sort())
})

test('da un tema distinto por idea y una categoría nueva no la necesita', () => {
  const brief = briefFor('unas', 10)!
  expect(new Set(brief.temas).size).toBe(10)
  expect(brief.foto).toContain('mano')
  expect(briefFor('categoria-nueva', 3)).toBeUndefined()
})

test('cerca de una de cada cinco ideas sale de tendencias', () => {
  const random = seeded('tendencias')
  const all = Array.from({ length: 1000 }, () => briefFor('unas', 1, random)!.temas[0]!)
  const share = all.filter((t) => GUIDES.unas!.tendencias!.includes(t)).length / all.length
  expect(share).toBeGreaterThan(0.15)
  expect(share).toBeLessThan(0.25)
})
