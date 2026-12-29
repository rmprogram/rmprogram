export type Size = { width: number; height: number }
export type Tile = Size & { x: number; y: number }

const MIN_COLUMN = 220

/** Anuncio que va después de la imagen número `after`, contando desde cero. */
export type AdPlace = { after: number; place: Tile }

/** Imágenes que hay como mínimo entre un anuncio y otro. */
const AD_EVERY = 14
/** Alto de la palabra "Anuncios" sobre cada uno. */
export const AD_LABEL = 28
/** Alto en una columna de computadora y en la franja del celular, donde una columna es muy angosta para un anuncio. */
const AD_HEIGHT = { column: 400 + AD_LABEL, band: 280 + AD_LABEL }
/** Las dos columnas deben cerrar parejas antes de la franja: estas imágenes previas se estiran o recortan un poco. */
const BAND_LEAD = 9
/** Cuánto, como máximo. */
const BAND_FIT = 0.12
/** Si no alcanza, la franja espera a otra imagen, pero no más de estas. */
const BAND_PATIENCE = 20

/** 2 columnas en celular, 3 en tableta y de 4 a 7 en computadora. */
export function columnsFor(width: number): number {
  if (width < 640) return 2
  const fit = Math.floor(width / (MIN_COLUMN + 16))
  return Math.min(7, Math.max(width < 900 ? 3 : 4, fit))
}

/**
 * Pone cada tarjeta en la columna más corta. El resultado de las primeras
 * no depende de las que vienen después, así que cargar más no mueve nada.
 */
export function layoutMasonry(
  items: readonly Size[],
  { width, columns, gap, footer = 0, ads: withAds = false }: {
    width: number
    columns: number
    gap: number
    /** Alto del texto bajo cada imagen. */
    footer?: number
    ads?: boolean
  },
): { tiles: Tile[]; ads: AdPlace[]; height: number } {
  const column = (width - gap * (columns - 1)) / columns
  const heights = new Array<number>(columns).fill(0)
  const shortestColumn = () => {
    let shortest = 0
    for (let i = 1; i < columns; i++) if (heights[i]! < heights[shortest]! - 0.5) shortest = i
    return shortest
  }
  const ads: AdPlace[] = []
  let sinceAd = 0
  /** Decide solo con lo que ya está puesto, para que cargar más tampoco mueva los anuncios. */
  const placeAd = (after: number) => {
    const bottom = Math.max(...heights)
    if (columns > 2) {
      const x = shortestColumn()
      ads.push({ after, place: { x: x * (column + gap), y: heights[x]!, width: column, height: AD_HEIGHT.column } })
      heights[x]! += AD_HEIGHT.column + gap
    } else {
      if (bottom - Math.min(...heights) > 1 && sinceAd < AD_EVERY + BAND_PATIENCE) return
      ads.push({ after, place: { x: 0, y: bottom, width, height: AD_HEIGHT.band } })
      heights.fill(bottom + AD_HEIGHT.band + gap)
    }
    sinceAd = 0
  }
  const tiles = items.map((item, index) => {
    const shortest = shortestColumn()
    const ratio = item.width > 0 && item.height > 0 ? item.height / item.width : 1
    let height = Math.round(column * ratio)
    if (withAds && columns === 2 && sinceAd + BAND_LEAD >= AD_EVERY) {
      // Cuánto se pasaría de la otra columna. Sirve que quede pareja, o justo a una foto alta (la forma más común) de estarlo.
      const lead = heights[shortest]! + height + footer + gap - Math.max(...heights)
      const photo = Math.round(column * 1.5) + footer + gap
      const off = lead - photo * Math.round(lead / photo)
      const most = Math.floor(height * BAND_FIT)
      height -= Math.max(-most, Math.min(most, off))
    }
    const tile = { x: shortest * (column + gap), y: heights[shortest]!, width: column, height }
    heights[shortest]! += height + footer + gap
    if (withAds && ++sinceAd >= AD_EVERY) placeAd(index)
    return tile
  })
  return { tiles, ads, height: tiles.length ? Math.max(...heights) - gap : 0 }
}
