const UNITS = [
  [525_600, (n: number) => `${n} a`],
  [43_200, (n: number) => (n === 1 ? '1 mes' : `${n} meses`)],
  [10_080, (n: number) => `${n} sem`],
  [1440, (n: number) => `${n} d`],
  [60, (n: number) => `${n} h`],
  [1, (n: number) => `${n} min`],
] as const

/** Hace cuánto, en corto: "5 min", "3 d", "2 meses". */
export function ago(date: string, now = Date.now()): string {
  const minutes = (now - Date.parse(date)) / 60_000
  for (const [size, label] of UNITS) if (minutes >= size) return label(Math.floor(minutes / size))
  return 'ahora'
}
