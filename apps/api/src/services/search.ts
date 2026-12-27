import { normalizeText, type AiProvider } from '@vizora/ai'
import { schema, type Db } from '@vizora/db'
import { FEED_PAGE_SIZE, MAX_QUERY_LENGTH } from '@vizora/shared'
import { and, asc, cosineDistance, desc, eq, inArray, lte, or, sql } from 'drizzle-orm'
import { recordEvent } from './events.ts'
import { ensureViewer } from './viewer.ts'
import { queryVector } from './query-vector.ts'
import { createSnapshots } from './snapshots.ts'

/**
 * Parecido mínimo (coseno) para que una imagen salga por significado. Cada generador da escalas distintas.
 * El de OpenAI se midió el 27 de diciembre de 2026 con 240 imágenes y 30 búsquedas: lo que no está en la
 * galería (perros, guitarra, computadora) llega a 0,35 y lo que sí está empieza en 0,40.
 */
export const MIN_SIMILARITY: Record<AiProvider['name'], number> = { fake: 0.2, openai: 0.37 }
/** Máximo de candidatas que aporta cada una de las dos listas. */
const CANDIDATES = 500
/** Constante habitual del rango recíproco. */
const RRF_K = 60

const snapshot = createSnapshots()

/** Deja la consulta lista para usar: sin caracteres invisibles y de 100 letras como mucho. */
export function cleanQuery(q: string): string {
  const flat = q.replace(/[\p{C}\s]+/gu, ' ').trim()
  return Array.from(flat).slice(0, MAX_QUERY_LENGTH).join('').trim()
}

/** Condición común: publicadas y de categorías activas. */
export const visible = and(eq(schema.images.status, 'published'), eq(schema.categories.active, true))

async function byWords(db: Db, normalized: string): Promise<string[]> {
  const { images, categories } = schema
  const query = sql`websearch_to_tsquery('spanish', vizora_unaccent(${normalized}))`
  const rows = await db.select({ id: images.id }).from(images)
    .innerJoin(categories, eq(categories.id, images.categoryId))
    .where(and(visible, or(
      sql`${images.search} @@ ${query}`,
      sql`to_tsvector('spanish', vizora_unaccent(${categories.name})) @@ ${query}`,
    )))
    .orderBy(desc(sql`ts_rank_cd(${images.search}, ${query})`), desc(images.createdAt), asc(images.id))
    .limit(CANDIDATES)
  return rows.map((r) => r.id)
}

async function byMeaning(db: Db, ai: AiProvider, text: string): Promise<string[]> {
  const vector = await queryVector(db, ai, text)
  if (!vector) return []
  const { images, categories } = schema
  const distance = cosineDistance(images.embedding, vector)
  const rows = await db.select({ id: images.id }).from(images)
    .innerJoin(categories, eq(categories.id, images.categoryId))
    .where(and(visible, lte(distance, 1 - MIN_SIMILARITY[ai.name])))
    // El "+ 0" evita el índice aproximado, que con filtros puede devolver menos filas.
    .orderBy(sql`(${distance}) + 0`, asc(images.id))
    .limit(CANDIDATES)
  return rows.map((r) => r.id)
}

/** Une las listas sumando 1 / (K + puesto): sube lo que aparece alto en ambas. */
function fuse(lists: string[][]): string[] {
  const scores = new Map<string, number>()
  for (const list of lists) {
    list.forEach((id, rank) => scores.set(id, (scores.get(id) ?? 0) + 1 / (RRF_K + rank + 1)))
  }
  return [...scores].sort((a, b) => b[1] - a[1]).map(([id]) => id)
}

export async function searchImages(
  { db, ai }: { db: Db; ai: AiProvider },
  { q, offset, limit, viewerId = '' }: { q: string; offset: number; limit: number; viewerId?: string },
): Promise<{ ids: string[]; total: number }> {
  const text = cleanQuery(q)
  const normalized = normalizeText(text)
  if (!normalized) return { ids: [], total: 0 }

  const all = await snapshot(db, `${viewerId}|${text.toLowerCase()}`, offset, async () => (
    fuse(await Promise.all([byWords(db, normalized), byMeaning(db, ai, text)]))
  ))
  return { ids: all.slice(offset, offset + limit), total: all.length }
}

/** Categoría que más se repite entre las imágenes. Si empatan, la de la mejor colocada. */
async function mainCategory(db: Db, ids: string[]): Promise<string | undefined> {
  if (!ids.length) return undefined
  const { images } = schema
  const rows = await db.select({ id: images.id, categoryId: images.categoryId }).from(images).where(inArray(images.id, ids))
  const byId = new Map(rows.map((r) => [r.id, r.categoryId]))
  const counts = new Map<string, number>()
  for (const id of ids) {
    const category = byId.get(id)
    if (category) counts.set(category, (counts.get(category) ?? 0) + 1)
  }
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0]
}

/**
 * Anota la búsqueda, que el bot usa para saber qué falta, y suma gustos.
 * Se llama solo al pedir la primera página.
 */
export async function recordSearch(
  db: Db, { viewerId, q, ids, total }: { viewerId: string; q: string; ids: string[]; total: number },
): Promise<void> {
  const query = cleanQuery(q)
  const normalized = normalizeText(query)
  if (!normalized) return
  await ensureViewer(db, viewerId)
  await db.insert(schema.searches).values({ viewerId, query, normalized, results: total })
  const categoryId = await mainCategory(db, ids.slice(0, FEED_PAGE_SIZE))
  if (categoryId) await recordEvent(db, { viewerId, kind: 'search', categoryId })
}
