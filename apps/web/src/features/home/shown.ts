import { storage } from '../../lib/storage.ts'
import type { ShownMemory } from './feed-pages.ts'

const KEY = 'mostradas'
/** Pasado este rato ya no es una recarga: lo que no llegó a verse puede salir otra vez. */
const TTL_MS = 10 * 60_000

/** Sobrevive a recargar la página, que es cuando más se nota que el inicio repita. */
export const shownMemory: ShownMemory & { forget(): void } = {
  read() {
    try {
      const { at, ids } = JSON.parse(storage.get(KEY) ?? '') as { at: number; ids: string[] }
      return Date.now() - at < TTL_MS && Array.isArray(ids) ? ids : []
    } catch {
      return []
    }
  },
  write: (ids) => storage.set(KEY, JSON.stringify({ at: Date.now(), ids })),
  forget: () => storage.remove(KEY),
}
