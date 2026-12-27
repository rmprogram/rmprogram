import { CATEGORIES } from '@vizora/shared'
import { expect, test } from 'vitest'
import { seeded } from './fake-art.ts'
import { createBriefer, GUIDES } from './guide.ts'

const briefFor = createBriefer()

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
  const brief = createBriefer(random)
  const all = Array.from({ length: 1000 }, () => brief('unas', 1)!.temas[0]!)
  const share = all.filter((t) => GUIDES.unas!.tendencias!.includes(t)).length / all.length
  expect(share).toBeGreaterThan(0.15)
  expect(share).toBeLessThan(0.25)
})

test('solo diseño y negocios pueden llevar palabras', () => {
  const allowed = Object.keys(GUIDES).filter((id) => briefFor(id, 1)!.texto.startsWith('Puede'))
  expect(allowed.sort()).toEqual(['diseno', 'negocios'])
})

test('ningún tema se repite dentro de su categoría', () => {
  for (const { temas, tendencias = [] } of Object.values(GUIDES)) {
    expect(new Set([...temas, ...tendencias]).size).toBe(temas.length + tendencias.length)
  }
})

test('una categoría sin guía no se confunde con algo propio del lenguaje', () => {
  expect(briefFor('constructor', 5)).toBeUndefined()
})

test('entre una tanda y otra no repite un tema hasta usar todos', () => {
  const brief = createBriefer(seeded('tandas'))
  const { temas } = GUIDES.bebidas!
  const used = Array.from({ length: 4 }, () => brief('bebidas', 3)!.temas).flat().filter((t) => temas.includes(t))
  expect(new Set(used).size).toBe(used.length)
})

test('cada idea trae su propia luz y sus colores', () => {
  const { ambientes } = briefFor('bebidas', 10)!
  expect(new Set(ambientes).size).toBe(10)
  expect(new Set(ambientes.map((a) => a.split('; ')[0])).size).toBe(10)
  // En un dibujo la luz de una foto no aplica: solo colores.
  expect(briefFor('ilustracion', 5)!.ambientes.join()).not.toContain('; ')
})
