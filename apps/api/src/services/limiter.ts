/**
 * Cuenta usos por clave en una ventana de tiempo. Vive en memoria: alcanza porque la API
 * corre en un solo proceso, y no deja en la base rastro de quién se conecta.
 */
export function createLimiter(max: number, windowMs: number) {
  const used = new Map<string, { total: number; until: number }>()
  return {
    /** Anota un uso. Devuelve false si ya no quedaba ninguno. */
    take(key: string, now = Date.now()): boolean {
      if (used.size > 20_000) for (const [k, { until }] of used) if (until <= now) used.delete(k)
      const known = used.get(key)
      if (!known || known.until <= now) {
        used.set(key, { total: 1, until: now + windowMs })
        return max > 0
      }
      if (known.total >= max) return false
      known.total++
      return true
    },
  }
}

const HOUR_MS = 60 * 60 * 1000

/** Topes por conexión: cambiar de visitante o abrir otra cuenta es gratis; de conexión, no. */
export const createLimits = () => ({
  /** Cada conexión suma una vez por hora a la popularidad de una imagen. */
  popularity: createLimiter(1, HOUR_MS),
  /** Mientras el correo no se confirme, abrir más cuentas no debe dar más imágenes sin fin. */
  creations: createLimiter(6, 24 * HOUR_MS),
})
export type Limits = ReturnType<typeof createLimits>
