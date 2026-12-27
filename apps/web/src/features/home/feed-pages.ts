import type { Feed } from '@vizora/shared'

const MAX_EXCLUDE = 1000
/** Al volver a empezar, las últimas que vio no deben ser las primeras en salir. */
const KEEP_AWAY = 20

/** Pide páginas del inicio recordando lo que ya se cargó en esta visita. */
export function createFeedLoader(fetchFeed: (exclude: string[]) => Promise<Feed>) {
  let loaded: string[] = []
  let listed = new Set<string>()

  async function next(): Promise<Feed> {
    const page = await fetchFeed(loaded.slice(-MAX_EXCLUDE))
    const items = page.items.filter((item) => !listed.has(item.id))
    for (const { id } of items) listed.add(id)
    loaded.push(...items.map((item) => item.id))
    return { ...page, items }
  }

  /** Otra primera página. Si ya no queda nada nuevo, vuelve a empezar. */
  async function renew(): Promise<Feed> {
    for (const exclude of [loaded.slice(-MAX_EXCLUDE), loaded.slice(-KEEP_AWAY), []]) {
      const page = await fetchFeed(exclude)
      if (!page.items.length && exclude.length) continue
      const ids = page.items.map((item) => item.id)
      listed = new Set(ids)
      loaded = [...exclude, ...ids]
      return page
    }
    return { items: [], repeated: true }
  }

  return { next, renew }
}

export type FeedLoader = ReturnType<typeof createFeedLoader>
