import { storage } from '../../lib/storage.ts'

const KEY = 'pedido'
const TTL_MS = 24 * 3_600_000
const same = (q: string) => q.trim().replace(/\s+/g, ' ').toLowerCase()

/** El último pedido en marcha, para seguirlo si la persona recarga o vuelve más tarde. */
export const pendingCreation = {
  keep: (q: string, id: string, at = Date.now()) => storage.set(KEY, JSON.stringify({ q: same(q), id, at })),
  of(q: string): string | undefined {
    try {
      const kept = JSON.parse(storage.get(KEY) ?? '') as { q: string; id: string; at: number }
      return kept.q === same(q) && Date.now() - kept.at < TTL_MS ? kept.id : undefined
    } catch {
      return undefined
    }
  },
  clear: () => storage.remove(KEY),
}
