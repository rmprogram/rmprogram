import { describe, expect, test } from 'vitest'
import { columnsFor, layoutMasonry } from './masonry-layout.ts'

const tall = { width: 1024, height: 1536 }
const square = { width: 1024, height: 1024 }
const wide = { width: 1536, height: 1024 }

describe('columnas según el ancho', () => {
  test('2 en celular y de 4 a 7 en computadora', () => {
    expect(columnsFor(320)).toBe(2)
    expect(columnsFor(390)).toBe(2)
    expect(columnsFor(768)).toBe(3)
    // Una ventana de 1024 con márgenes y barra de scroll.
    expect(columnsFor(960)).toBe(4)
    expect(columnsFor(1305)).toBe(5)
    expect(columnsFor(1920)).toBe(7)
    expect(columnsFor(3840)).toBe(7)
  })
})

describe('reparto de tarjetas', () => {
  test('cada tarjeta va a la columna más corta', () => {
    const { tiles } = layoutMasonry([tall, wide, square, square], { width: 210, columns: 2, gap: 10 })
    expect(tiles.map((t) => t.x)).toEqual([0, 110, 110, 0])
    expect(tiles[0]).toEqual({ x: 0, y: 0, width: 100, height: 150 })
    expect(tiles[2]!.y).toBe(tiles[1]!.height + 10)
    expect(tiles[3]!.y).toBe(160)
  })

  test('agregar tarjetas no mueve las anteriores', () => {
    const list = Array.from({ length: 60 }, (_, i) => [tall, wide, square][(i * 7) % 3]!)
    const options = { width: 1392, columns: 5, gap: 16 }
    const before = layoutMasonry(list.slice(0, 20), options).tiles
    expect(layoutMasonry(list, options).tiles.slice(0, 20)).toEqual(before)
  })

  test('el espacio para el menú va debajo de cada imagen, sin cambiar su forma', () => {
    const { tiles, height } = layoutMasonry([tall, tall, square], { width: 210, columns: 2, gap: 10, footer: 24 })
    expect(tiles[0]).toEqual({ x: 0, y: 0, width: 100, height: 150 })
    expect(tiles[2]!.y).toBe(184)
    expect(height).toBe(308)
  })

  test('la altura cubre la columna más larga y una lista vacía mide 0', () => {
    expect(layoutMasonry([tall, square], { width: 210, columns: 2, gap: 10 }).height).toBe(150)
    expect(layoutMasonry([], { width: 210, columns: 2, gap: 10 })).toEqual({ tiles: [], height: 0 })
  })

  test('medidas imposibles se tratan como cuadrado', () => {
    const { tiles } = layoutMasonry([{ width: 0, height: 0 }], { width: 210, columns: 2, gap: 10 })
    expect(tiles[0]!.height).toBe(100)
  })
})
