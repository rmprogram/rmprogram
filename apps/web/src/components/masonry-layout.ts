export type Size = { width: number; height: number }
export type Tile = Size & { x: number; y: number }

const MIN_COLUMN = 220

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
  { width, columns, gap, footer = 0 }: { width: number; columns: number; gap: number; /** Alto del texto bajo cada imagen. */ footer?: number },
): { tiles: Tile[]; height: number } {
  const column = (width - gap * (columns - 1)) / columns
  const heights = new Array<number>(columns).fill(0)
  const tiles = items.map((item) => {
    let shortest = 0
    for (let i = 1; i < columns; i++) if (heights[i]! < heights[shortest]! - 0.5) shortest = i
    const ratio = item.width > 0 && item.height > 0 ? item.height / item.width : 1
    const height = Math.round(column * ratio)
    const tile = { x: shortest * (column + gap), y: heights[shortest]!, width: column, height }
    heights[shortest]! += height + footer + gap
    return tile
  })
  return { tiles, height: tiles.length ? Math.max(...heights) - gap : 0 }
}
