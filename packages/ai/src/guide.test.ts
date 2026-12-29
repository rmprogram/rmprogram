import { CATEGORIES } from '@vizora/shared'
import { expect, test } from 'vitest'
import { seeded } from './fake-art.ts'
import { createBriefer, GUIDES } from './guide.ts'

const briefFor = createBriefer()

test('todas las categorías de arranque tienen guía', () => {
  expect(Object.keys(GUIDES).sort()).toEqual(CATEGORIES.map((c) => c.id).sort())
})

const isFree = (tema: string) => tema.startsWith('libre: ')

test('la mitad de los temas sale de la guía y la otra mitad los inventa el bot', () => {
  const brief = briefFor('unas', 10)
  expect(new Set(brief.temas).size).toBe(10)
  expect(brief.temas.filter(isFree)).toHaveLength(5)
  expect(brief.foto).toContain('mano')
})

test('nunca repite un tema de la guía, aunque el programa se reinicie; al terminarlos inventa todos', () => {
  const { temas, tendencias = [] } = GUIDES.bebidas!
  const total = temas.length + tendencias.length
  // Cada vuelta es un bot recién encendido que solo sabe cuántas imágenes hay.
  const seen = Array.from({ length: 60 }, (_, made) => createBriefer()('bebidas', 1, made).temas[0]!).filter((t) => !isFree(t))
  expect(seen).toHaveLength(total)
  expect(new Set(seen)).toEqual(new Set([...temas, ...tendencias]))
  expect(createBriefer()('bebidas', 8, 200).temas.every(isFree)).toBe(true)
})

test('las tendencias salen intercaladas, no todas al final', () => {
  const { tendencias = [] } = GUIDES.unas!
  const first = createBriefer()('unas', 12).temas
  expect(first.some((t) => tendencias.includes(t))).toBe(true)
})

test('las chispas para inventar cambian de una idea a otra y de un día a otro', () => {
  const day = (seed: string) => createBriefer(seeded(seed))('comida', 10, 500).temas
  const all = [...day('lunes'), ...day('martes'), ...day('miércoles')]
  expect(new Set(all).size).toBe(30)
})

test('una categoría creada en el panel no tiene guía: el bot inventa todo', () => {
  for (const id of ['categoria-nueva', 'constructor']) {
    const brief = briefFor(id, 4)
    expect(brief.foto).toBeUndefined()
    expect(brief.temas.every(isFree)).toBe(true)
    expect(brief.ambientes).toHaveLength(4)
  }
})

test('solo diseño, frases y negocios pueden llevar palabras', () => {
  const allowed = Object.keys(GUIDES).filter((id) => briefFor(id, 1).texto.startsWith('Puede llevar de una'))
  expect(allowed.sort()).toEqual(['diseno', 'frases', 'negocios'])
})

test('donde se ven productos la marca se inventa; en lo demás no hay texto', () => {
  for (const id of ['motos', 'autos', 'moda', 'zapatos', 'bebidas', 'ejercicio']) {
    expect(briefFor(id, 1).texto).toMatch(/marca inventada/)
    // La guía no debe pedir lo contrario en otra línea.
    expect(briefFor(id, 1).foto).not.toMatch(/sin marca|sin logotipos|insignias/i)
  }
  expect(briefFor('unas', 1).texto).toBe('Sin texto escrito dentro de la imagen.')
})

test('una de cada dos ideas con productos lleva marca inventada, dicho idea por idea', () => {
  const branded = (id: string) => briefFor(id, 10).ambientes.filter((a) => a.endsWith('; con marca inventada')).length
  expect(['motos', 'diseno', 'unas'].map(branded)).toEqual([5, 5, 0])
})

test('la chispa son dos palabras, para que inspire y no mande', () => {
  for (const tema of briefFor('peinados', 10, 500).temas) expect(tema.split(', ')).toHaveLength(2)
})

test('ningún tema se repite dentro de su categoría', () => {
  for (const { temas, tendencias = [] } of Object.values(GUIDES)) {
    expect(new Set([...temas, ...tendencias]).size).toBe(temas.length + tendencias.length)
  }
})

test('cada idea trae su propia luz y sus colores', () => {
  const { ambientes } = briefFor('bebidas', 10)
  expect(new Set(ambientes).size).toBe(10)
  expect(new Set(ambientes.map((a) => a.split('; ')[0])).size).toBe(10)
  // En un dibujo la luz de una foto no aplica: solo colores.
  expect(briefFor('ilustracion', 5).ambientes.join()).not.toContain('; ')
})
