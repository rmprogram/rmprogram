const TTL_MS = 10 * 60_000
const MAX_ENTRIES = 500

/**
 * Guarda el orden de una lista al pedir la primera página, para que las siguientes no repitan ni salten
 * aunque entre tanto lleguen imágenes nuevas. Vive en la memoria de este proceso.
 */
export function createSnapshots() {
  const stores = new WeakMap<object, Map<string, { ids: string[]; expires: number }>>()

  return async function snapshot(owner: object, key: string, offset: number, build: () => Promise<string[]>): Promise<string[]> {
    const store = stores.get(owner) ?? new Map<string, { ids: string[]; expires: number }>()
    stores.set(owner, store)
    const saved = store.get(key)
    if (offset > 0 && saved && saved.expires > Date.now()) return saved.ids

    const ids = await build()
    store.delete(key)
    store.set(key, { ids, expires: Date.now() + TTL_MS })
    if (store.size > MAX_ENTRIES) store.delete(store.keys().next().value!)
    return ids
  }
}
