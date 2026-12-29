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
    expect(layoutMasonry([], { width: 210, columns: 2, gap: 10 })).toEqual({ tiles: [], ads: [], height: 0 })
  })

  test('medidas imposibles se tratan como cuadrado', () => {
    const { tiles } = layoutMasonry([{ width: 0, height: 0 }], { width: 210, columns: 2, gap: 10 })
    expect(tiles[0]!.height).toBe(100)
  })
})

describe('anuncios entre las imágenes', () => {
  const list = Array.from({ length: 90 }, (_, i) => [tall, wide, square][(i * 7) % 3]!)
  const pc = { width: 1392, columns: 5, gap: 16, footer: 32, ads: true }
  const cel = { width: 374, columns: 2, gap: 8, footer: 32, ads: true }

  test('sin pedirlos no hay ninguno', () => {
    expect(layoutMasonry(list, { ...pc, ads: false }).ads).toEqual([])
  })

  test('el primero sale después de 14 imágenes y siempre hay muchas más imágenes que anuncios', () => {
    expect(layoutMasonry(list.slice(0, 13), pc).ads).toEqual([])
    for (const options of [pc, cel]) {
      const { ads } = layoutMasonry(list, options)
      expect(ads.length).toBeGreaterThan(1)
      ads.forEach(({ after }, i) => {
        const between = after - (ads[i - 1]?.after ?? -1)
        expect(between).toBeGreaterThanOrEqual(14)
        // Aunque las columnas nunca cierren parejas, el anuncio no se atrasa sin fin.
        expect(between).toBeLessThanOrEqual(34)
      })
    }
  })

  test('en computadora ocupa una columna y en celular todo el ancho', () => {
    const wideScreen = layoutMasonry(list, pc)
    for (const { place } of wideScreen.ads) expect(place.width).toBe(wideScreen.tiles[0]!.width)
    for (const { place } of layoutMasonry(list, cel).ads) expect(place).toMatchObject({ x: 0, width: 374 })
  })

  test('en celular las dos columnas cierran parejas antes de la franja, casi sin recortar', () => {
    // La mezcla real de la galería: casi todas altas.
    const real = Array.from({ length: 400 }, (_, i) => (i * 7919) % 100 < 80 ? tall : (i * 7919) % 100 < 92 ? square : wide)
    const { tiles, ads } = layoutMasonry(real, cel)
    let start = 0
    let gaps = 0
    for (const { after, place } of ads) {
      const bottoms = [0, 1].map((side) => Math.max(...tiles.slice(start, after + 1).filter((t) => (t.x > 0 ? 1 : 0) === side)
        .map((t) => t.y + t.height + cel.footer + cel.gap)))
      if (Math.abs(bottoms[0]! - bottoms[1]!) > 1) gaps++
      expect(place.y).toBe(Math.max(...bottoms))
      start = after + 1
    }
    expect(gaps / ads.length).toBeLessThan(0.1)
    tiles.forEach((tile, i) => {
      const cut = tile.height / (tile.width * (real[i]!.height / real[i]!.width))
      expect(cut).toBeGreaterThan(0.87)
      expect(cut).toBeLessThan(1.13)
    })
  })

  test('ningún anuncio toca una imagen', () => {
    for (const options of [pc, cel]) {
      const { tiles, ads, height } = layoutMasonry(list, options)
      for (const { place: ad } of ads) {
        expect(ad.y + ad.height).toBeLessThanOrEqual(height)
        for (const tile of tiles) {
          const apart = tile.x + tile.width + options.gap <= ad.x + 0.5 || ad.x + ad.width + options.gap <= tile.x + 0.5
            || tile.y + tile.height + options.footer + options.gap <= ad.y + 0.5 || ad.y + ad.height + options.gap <= tile.y + 0.5
          expect(apart).toBe(true)
        }
      }
    }
  })

  test('cargar más imágenes no mueve las anteriores ni sus anuncios', () => {
    for (const options of [pc, cel]) {
      const all = layoutMasonry(list, options)
      for (const count of [14, 20, 40]) {
        const part = layoutMasonry(list.slice(0, count), options)
        expect(all.tiles.slice(0, count)).toEqual(part.tiles)
        expect(all.ads.slice(0, part.ads.length)).toEqual(part.ads)
      }
    }
  })
})
