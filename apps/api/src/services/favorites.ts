import { schema, type Db } from '@vizora/db'
import { and, desc, eq, sql } from 'drizzle-orm'
import { recordEvent } from './events.ts'

export const FAVORITES_PAGE_SIZE = 30

/** Imágenes en la portada de un tablero. */
const BOARD_COVERS = 3

const { favorites, images, events, categories } = schema

type Owner = { userId: string; imageId: string }

/** Devuelve false si la imagen no existe o está oculta. Repetirlo no cambia nada. */
export async function saveFavorite(db: Db, { userId, viewerId, imageId }: Owner & { viewerId: string }): Promise<boolean> {
  return db.transaction(async (tx) => {
    const [image] = await tx.select({ categoryId: images.categoryId }).from(images)
      .where(and(eq(images.id, imageId), eq(images.status, 'published')))
    if (!image) return false
    // La clave única hace que de dos toques a la vez solo uno inserte.
    const added = await tx.insert(favorites).values({ userId, imageId }).onConflictDoNothing()
      .returning({ imageId: favorites.imageId })
    if (!added.length) return true
    // Quitar y volver a guardar no suma puntos otra vez.
    const [counted] = await tx.select({ id: events.id }).from(events).where(and(
      eq(events.viewerId, viewerId), eq(events.imageId, imageId), eq(events.kind, 'save'),
    )).limit(1)
    if (!counted) await recordEvent(tx, { viewerId, kind: 'save', imageId, categoryId: image.categoryId })
    return true
  })
}

export async function removeFavorite(db: Db, { userId, imageId }: Owner): Promise<void> {
  await db.delete(favorites).where(and(eq(favorites.userId, userId), eq(favorites.imageId, imageId)))
}

/** Microsegundos e identificador de la última entregada. Sirve aunque esa ya se haya quitado. */
export const CURSOR = /^(\d{1,16})_([A-Za-z0-9]{1,40})$/

export async function listFavorites(
  db: Db, userId: string, { cursor, categoryId, search }: { cursor?: string; categoryId?: string; search?: string } = {},
): Promise<{ ids: string[]; nextCursor: string | null }> {
  const [, micros, lastId] = cursor?.match(CURSOR) ?? []
  const rows = await db.select({
    id: favorites.imageId,
    micros: sql<string>`(extract(epoch from ${favorites.createdAt}) * 1000000)::bigint`,
  }).from(favorites)
    .innerJoin(images, and(eq(images.id, favorites.imageId), eq(images.status, 'published')))
    .innerJoin(categories, eq(categories.id, images.categoryId))
    .where(and(
      eq(favorites.userId, userId),
      categoryId ? eq(images.categoryId, categoryId) : undefined,
      search ? sql`position(vizora_unaccent(${search}) in
        vizora_unaccent(concat_ws(' ', ${images.title}, ${categories.name}, array_to_string(${images.tags}, ' ')))) > 0` : undefined,
      micros ? sql`(${favorites.createdAt}, ${favorites.imageId}) <
        (timestamptz 'epoch' + ${micros}::bigint * interval '1 microsecond', ${lastId})` : undefined,
    ))
    .orderBy(desc(favorites.createdAt), desc(favorites.imageId))
    .limit(FAVORITES_PAGE_SIZE + 1)
  const page = rows.slice(0, FAVORITES_PAGE_SIZE)
  const last = page.at(-1)
  return {
    ids: page.map((r) => r.id),
    nextCursor: rows.length > page.length && last ? `${last.micros}_${last.id}` : null,
  }
}

/** Un tablero por tema, del guardado más reciente al más antiguo. */
export async function listBoards(db: Db, userId: string) {
  const newest = sql`${favorites.createdAt} desc, ${favorites.imageId} desc`
  return db.select({
    id: categories.id,
    name: categories.name,
    count: sql<number>`count(*)::int`,
    savedAt: sql<string>`max(${favorites.createdAt})`,
    covers: sql<string[]>`(array_agg(${favorites.imageId} order by ${newest}))[1:${sql.raw(String(BOARD_COVERS))}]`,
  }).from(favorites)
    .innerJoin(images, and(eq(images.id, favorites.imageId), eq(images.status, 'published')))
    .innerJoin(categories, eq(categories.id, images.categoryId))
    .where(eq(favorites.userId, userId))
    .groupBy(categories.id)
    .orderBy(desc(sql`max(${favorites.createdAt})`), categories.id)
}
