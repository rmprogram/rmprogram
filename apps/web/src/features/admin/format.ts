/** Dos decimales; hasta cuatro si el monto tiene fracciones de centavo. */
export function usd(value: number): string {
  return `${value.toLocaleString('es', { minimumFractionDigits: 2, maximumFractionDigits: 4 })} USD`
}

/** En UTC, igual que se cuenta el gasto. */
export function when(iso: string): string {
  const date = new Date(iso).toLocaleString('es', {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'UTC',
  })
  return `${date} UTC`
}

export const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`
