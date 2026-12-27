import type { Feed } from '@vizora/shared'

const MAX_EXCLUDE = 1000
const MAX_SHOWN = 300

export type FeedAsk = { exclude: string[]; shown: string[] }
/** Dónde se recuerda lo mostrado, de lo más antiguo a lo más nuevo. */
export type ShownMemory = { read(): string[]; write(shown: string[]): void }

function inMemory(): ShownMemory {
  let kept: string[] = []
  return { read: () => kept, write: (shown) => { kept = shown } }
}

/** Pide páginas del inicio. Lo mostrado hace poco no se excluye: el servidor lo deja para el final. */
export function createFeedLoader(fetchFeed: (ask: FeedAsk) => Promise<Feed>, memory: ShownMemory = inMemory()) {
  let loaded: string[] = []

  async function load(before: string[]): Promise<Feed> {
    const page = await fetchFeed({ exclude: before.slice(-MAX_EXCLUDE), shown: memory.read() })
    const listed = new Set(before)
    const items = page.items.filter((item) => !listed.has(item.id))
    const ids = items.map((item) => item.id)
    loaded = [...before, ...ids]
    const now = new Set(ids)
    memory.write([...memory.read().filter((id) => !now.has(id)), ...ids].slice(-MAX_SHOWN))
    return { ...page, items }
  }

  return {
    next: () => load(loaded),
    /** Otra primera página. */
    renew: () => load([]),
  }
}

export type FeedLoader = ReturnType<typeof createFeedLoader>
