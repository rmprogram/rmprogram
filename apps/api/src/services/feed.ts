import { schema, type Db } from '@vizora/db'
import { and, asc, eq, inArray, notInArray } from 'drizzle-orm'
import { loadTaste, neighbours, similarities, type Taste } from './taste.ts'

export type FeedRequest = {
  viewerId: string
  limit: number
  category?: string
  exclude: string[]
  /** Mostradas hace un momento, aunque no llegaran a contarse como vistas. */
  shown: string[]
  now?: Date
  random?: () => number
}

type Candidate = { id: string; category: string; popularity: number; createdAt: Date; seenAt: Date | null }
type Scored = { c: Candidate; score: number }

const MAX_RUN = 3
/** Parte de cada página para populares y para temas distintos (3 de cada 20). */
const EXTRA_SHARE = 3 / 20
const SAMPLE_PER_CATEGORY = 60
const SAMPLE_ANY = 200

export async function buildFeed(db: Db, request: FeedRequest): Promise<{ ids: string[]; repeated: boolean }> {
  const { viewerId, limit, category, exclude, shown, now = new Date(), random = Math.random } = request
  const place = new Map(shown.map((id, i) => [id, i]))
  const eligible = (await loadEligible(db, viewerId, category, exclude)).map((c) => {
    const at = place.get(c.id)
    return at === undefined ? c : { ...c, seenAt: new Date(now.getTime() - shown.length + at) }
  })
  const unseen = eligible.filter((c) => !c.seenAt)
  const previous = await categoriesOf(db, exclude.slice(-MAX_RUN))

  let fresh: Candidate[] = []
  if (unseen.length) {
    const taste = await loadTaste(db, viewerId, now)
    const size = Math.min(limit, unseen.length)
    fresh = taste.affinity.size || taste.refs.size
      ? await pickByTaste(db, unseen, taste, size, category !== undefined, random)
      : pickCold(unseen, size, category !== undefined, random)
    fresh = spread(fresh, previous)
  }

  // Sin nuevas suficientes, vuelven las que vio hace más tiempo.
  const old = eligible.filter((c) => c.seenAt)
    .map((c) => ({ c, tie: random() }))
    .sort((a, b) => a.c.seenAt!.getTime() - b.c.seenAt!.getTime() || a.tie - b.tie)
    .slice(0, limit - fresh.length).map(({ c }) => c)
  const again = spread(old, [...previous, ...fresh.map((c) => c.category)])

  return { ids: [...fresh, ...again].map((c) => c.id), repeated: again.length > 0 }
}

/** Todo lo que puede salir: publicado, de categoría activa y no cargado en esta visita. */
async function loadEligible(db: Db, viewerId: string, category: string | undefined, exclude: string[]): Promise<Candidate[]> {
  const { images, categories, impressions } = schema
  return db.select({
    id: images.id, category: images.categoryId, popularity: images.popularity,
    createdAt: images.createdAt, seenAt: impressions.seenAt,
  }).from(images)
    .innerJoin(categories, and(eq(categories.id, images.categoryId), eq(categories.active, true)))
    .leftJoin(impressions, and(eq(impressions.imageId, images.id), eq(impressions.viewerId, viewerId)))
    .where(and(
      eq(images.status, 'published'),
      category ? eq(images.categoryId, category) : undefined,
      exclude.length ? notInArray(images.id, exclude) : undefined,
    ))
    .orderBy(asc(images.id))
}

/** Categorías de lo último cargado, para no alargar una racha entre páginas. */
async function categoriesOf(db: Db, ids: string[]): Promise<string[]> {
  if (!ids.length) return []
  const { images } = schema
  const rows = await db.select({ id: images.id, categoryId: images.categoryId }).from(images).where(inArray(images.id, ids))
  const byId = new Map(rows.map((r) => [r.id, r.categoryId]))
  return ids.flatMap((id) => byId.get(id) ?? [])
}

/** 14 de cada 20 por gusto, 3 populares y 3 de temas distintos. */
async function pickByTaste(
  db: Db, unseen: Candidate[], taste: Taste, size: number, oneCategory: boolean, random: () => number,
): Promise<Candidate[]> {
  // Puntuar todo sería lento con muchas imágenes: parecidas, algunas de cada gusto y algunas cualesquiera.
  const shuffled = shuffle(unseen, random)
  const groups = byCategory(shuffled)
  const near = new Set(await neighbours(db, taste.refs))
  const pool = new Set([
    ...unseen.filter((c) => near.has(c.id)),
    ...[...taste.affinity.keys()].flatMap((k) => groups.get(k)?.slice(0, SAMPLE_PER_CATEGORY) ?? []),
    ...shuffled.slice(0, Math.max(SAMPLE_ANY, size)),
  ])
  const sim = await similarities(db, taste.refs, [...pool].map((c) => c.id))
  const scored = [...pool]
    .map((c) => ({ c, score: 0.6 * (sim.get(c.id) ?? 0) + 0.4 * (taste.affinity.get(c.category) ?? 0) + 0.1 * random() }))
    .sort((a, b) => b.score - a.score)
  const ranked = scored.map(({ c }) => c)

  const extra = Math.round(size * EXTRA_SHARE)
  const page = new Page(size, oneCategory)
  const places = size - 2 * extra
  const liked = page.take(shareByTaste(scored, taste.affinity, places), places)

  const top = [...unseen].sort(byPopularity).slice(0, Math.max(20, 4 * extra))
  const popular = page.take(shuffle(top, random), extra)

  // Distintas: primero las categorías que menos le interesan, una de cada una.
  const others = shuffle([...groups], random)
    .sort(([a], [b]) => (taste.affinity.get(a) ?? 0) - (taste.affinity.get(b) ?? 0))
    .map(([, list]) => list)
  const different = page.take(roundRobin(others), extra)

  page.fill([...ranked, ...shuffled])
  const rest = page.items.slice(liked.length + popular.length + different.length)
  return interleave([[...liked, ...rest], popular, different])
}

/**
 * Reparte los lugares de gusto en proporción a la afinidad, para que el gusto principal no tape a los demás.
 * Recibe las candidatas de mayor a menor puntaje.
 */
function shareByTaste(scored: Scored[], affinity: Taste['affinity'], places: number): Candidate[] {
  const queues = new Map<string, Scored[]>()
  const others: Scored[] = []
  for (const item of scored) {
    if (!affinity.get(item.c.category)) others.push(item)
    else if (queues.has(item.c.category)) queues.get(item.c.category)!.push(item)
    else queues.set(item.c.category, [item])
  }

  const shares = [...queues].map(([category, queue]) => ({ weight: affinity.get(category)!, queue, taken: 0 }))
  for (let i = 0; i < places; i++) {
    // Sainte-Laguë: el lugar va a quien menos tiene para su afinidad. Las agotadas quedan fuera.
    const priority = (s: (typeof shares)[number]) => (s.taken < s.queue.length ? s.weight / (2 * s.taken + 1) : 0)
    const next = shares.reduce<(typeof shares)[number] | undefined>(
      (best, s) => (priority(s) > (best ? priority(best) : 0) ? s : best), undefined)
    if (!next) break
    next.taken++
  }

  const groups = shares.map((s) => s.queue.slice(0, s.taken))
  const chosen = others.splice(0, places - groups.reduce((sum, g) => sum + g.length, 0))
  // Una parecida de otra categoría entra si puntúa más que la última del grupo más grande.
  for (const item of others) {
    const largest = groups.reduce<Scored[]>((a, b) => (b.length > a.length ? b : a), [])
    if (largest.length < 2 || item.score <= largest.at(-1)!.score) break
    largest.pop()
    chosen.push(item)
  }
  return [...groups.flat(), ...chosen].sort((a, b) => b.score - a.score).map(({ c }) => c)
}

/** Sin historial ni temas: populares y recientes de muchas categorías. */
function pickCold(unseen: Candidate[], size: number, oneCategory: boolean, random: () => number): Candidate[] {
  const maxPopularity = unseen.reduce((max, c) => Math.max(max, c.popularity), 0) || 1
  const newest = [...unseen].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
  const ranked = newest
    .map((c, i) => ({ c, score: 0.5 * (c.popularity / maxPopularity) + 0.3 * (1 - i / newest.length) + 0.3 * random() }))
    .sort((a, b) => b.score - a.score)
    .map(({ c }) => c)
  // Al menos 5 categorías en la página, si las hay.
  const page = new Page(size, oneCategory, Math.ceil(size / 5))
  page.take(ranked, size)
  page.fill(ranked)
  return page.items
}

/** Página en construcción: sin repetidas y sin que una categoría la acapare. */
class Page {
  readonly items: Candidate[] = []
  private readonly used = new Set<string>()
  private readonly counts = new Map<string, number>()
  private readonly cap: number

  constructor(private readonly size: number, oneCategory: boolean, cap?: number) {
    // Con más de este tope no se puede evitar 4 seguidas.
    this.cap = oneCategory ? size : (cap ?? Math.floor((MAX_RUN * (size + 1)) / (MAX_RUN + 1)))
  }

  take(from: Candidate[], count: number, capped = true): Candidate[] {
    const taken: Candidate[] = []
    for (const c of from) {
      if (taken.length >= count || this.items.length >= this.size) break
      const n = this.counts.get(c.category) ?? 0
      if (this.used.has(c.id) || (capped && n >= this.cap)) continue
      this.used.add(c.id)
      this.counts.set(c.category, n + 1)
      this.items.push(c)
      taken.push(c)
    }
    return taken
  }

  /** La página siempre sale completa, aunque haya que romper las proporciones. */
  fill(from: Candidate[]): void {
    this.take(from, this.size)
    this.take(from, this.size, false)
  }
}

/** Reordena lo justo para no pasar de 3 seguidas de una categoría. */
function spread(items: Candidate[], previous: string[]): Candidate[] {
  const queue = [...items]
  const left = new Map<string, number>()
  for (const c of queue) left.set(c.category, (left.get(c.category) ?? 0) + 1)
  let last = previous.at(-1)
  let run = 0
  while (run < previous.length && previous[previous.length - 1 - run] === last) run++

  const out: Candidate[] = []
  while (queue.length) {
    const allowed = (c: Candidate) => c.category !== last || run < MAX_RUN
    // Que lo que quede después todavía se pueda repartir.
    const leavesRoom = (c: Candidate) => [...left].every(([category, total]) => {
      const count = total - (category === c.category ? 1 : 0)
      const others = queue.length - 1 - count
      const current = category === c.category ? (c.category === last ? run + 1 : 1) : 0
      return count <= MAX_RUN * others + MAX_RUN - current
    })
    let index = queue.findIndex((c) => allowed(c) && leavesRoom(c))
    if (index < 0) index = Math.max(queue.findIndex(allowed), 0)
    const [next] = queue.splice(index, 1) as [Candidate]
    left.set(next.category, left.get(next.category)! - 1)
    run = next.category === last ? run + 1 : 1
    last = next.category
    out.push(next)
  }
  return out
}

/** Reparte cada grupo a lo largo de la página. */
function interleave(groups: Candidate[][]): Candidate[] {
  return groups.flatMap((group) => group.map((c, i) => ({ c, at: (i + 0.5) / group.length })))
    .sort((a, b) => a.at - b.at)
    .map(({ c }) => c)
}

function roundRobin(lists: Candidate[][]): Candidate[] {
  const longest = lists.reduce((max, l) => Math.max(max, l.length), 0)
  return Array.from({ length: longest }, (_, i) => lists.flatMap((l) => l[i] ?? [])).flat()
}

function byCategory(items: Candidate[]): Map<string, Candidate[]> {
  const groups = new Map<string, Candidate[]>()
  for (const c of items) {
    const list = groups.get(c.category)
    if (list) list.push(c)
    else groups.set(c.category, [c])
  }
  return groups
}

const byPopularity = (a: Candidate, b: Candidate) =>
  b.popularity - a.popularity || b.createdAt.getTime() - a.createdAt.getTime()

function shuffle<T>(items: T[], random: () => number): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[out[i], out[j]] = [out[j]!, out[i]!]
  }
  return out
}
