import { schema, type Db } from '@vizora/db'
import { and, asc, cosineDistance, eq, ne, sql } from 'drizzle-orm'
import { visible } from './search.ts'
import { createSnapshots } from './snapshots.ts'

/** Hasta dónde se puede seguir bajando en las parecidas. */
const MAX_SIMILAR = 200

const snapshot = createSnapshots()

/** Imágenes más cercanas por significado. Devuelve null si la de origen no está publicada. */
export async function similarImages(
  db: Db, { id, offset, limit, viewerId }: { id: string; offset: number; limit: number; viewerId: string },
): Promise<{ ids: string[]; total: number } | null> {
  // PostgreSQL rechaza el carácter nulo: un identificador así no existe.
  if (id.includes('\u0000')) return null
  const { images, categories } = schema
  const [source] = await db.select({ embedding: images.embedding }).from(images)
    .where(and(eq(images.id, id), eq(images.status, 'published')))
  if (!source) return null

  const all = await snapshot(db, `${viewerId}|${id}`, offset, async () => {
    const rows = await db.select({ id: images.id }).from(images)
      .innerJoin(categories, eq(categories.id, images.categoryId))
      .where(and(visible, ne(images.id, id)))
      // Recorrido exacto: con el índice HNSW y filtros podrían llegar menos filas de las pedidas.
      .orderBy(sql`(${cosineDistance(images.embedding, source.embedding)}) + 0`, asc(images.id))
      .limit(MAX_SIMILAR)
    return rows.map((r) => r.id)
  })
  return { ids: all.slice(offset, offset + limit), total: all.length }
}
