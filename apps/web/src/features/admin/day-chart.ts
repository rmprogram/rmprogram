/** Tope redondo del eje. Nunca menos de 5, para que un día con una persona no parezca lleno. */
export function niceTop(max: number): number {
  for (let unit = 1; ; unit *= 10) {
    const step = [1, 1.5, 2, 3, 4, 5, 6, 8].find((n) => n * unit >= Math.max(5, max))
    if (step) return step * unit
  }
}

/** Qué día queda debajo de una posición del gráfico. */
export const dayAt = (x: number, width: number, days: number) =>
  Math.max(0, Math.min(days - 1, Math.floor((x / width) * days)))

/** "2026-12-31" → "31 dic". */
export const dayLabel = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString('es', { day: 'numeric', month: 'short', timeZone: 'UTC' })
