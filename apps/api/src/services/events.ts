import { schema, type DbOrTx } from '@vizora/db'
import { EVENT_POINTS, type EventKind } from '@vizora/shared'
import { and, eq, gt, inArray, sql } from 'drizzle-orm'
import { ensureViewer } from './viewer.ts'

export type NewEvent = {
  viewerId: string
  kind: EventKind
  imageId?: string
  categoryId?: string
  /** Falso cuando ya contó para la popularidad desde la misma conexión. */
  popular?: boolean
  now?: Date
}

const REPEAT_WINDOW_MS = 60 * 60 * 1000
const ONCE_AN_HOUR: readonly EventKind[] = ['open', 'download', 'share']

/** Suma puntos a los gustos de una persona y a la popularidad de la imagen. */
export async function recordEvent(
  db: DbOrTx, { viewerId, kind, imageId, categoryId, popular = true, now = new Date() }: NewEvent,
): Promise<void> {
  const { events, images } = schema
  const points = EVENT_POINTS[kind]
  await db.transaction(async (tx) => {
    // Repetirlo enseguida no dice nada nuevo sobre el gusto y permitiría inflar la popularidad.
    if (ONCE_AN_HOUR.includes(kind) && imageId) {
      const [recent] = await tx.select({ id: events.id }).from(events).where(and(
        eq(events.viewerId, viewerId), eq(events.kind, kind), eq(events.imageId, imageId),
        gt(events.createdAt, new Date(now.getTime() - REPEAT_WINDOW_MS)),
      )).limit(1)
      if (recent) return
    }
    await ensureViewer(tx, viewerId)
    await tx.insert(events).values({ viewerId, kind, imageId, categoryId, points, createdAt: now })
    if (imageId && popular) {
      await tx.update(images).set({ popularity: sql`${images.popularity} + ${points}` }).where(eq(images.id, imageId))
    }
  })
}

/** Anota lo que la persona ya vio. Ignora identificadores que no existan. */
export async function recordImpressions(
  db: DbOrTx, viewerId: string, imageIds: string[], now = new Date(),
): Promise<void> {
  const { impressions, images } = schema
  const known = await db.select({ imageId: images.id }).from(images).where(inArray(images.id, imageIds))
  if (!known.length) return
  await ensureViewer(db, viewerId)
  await db.insert(impressions).values(known.map(({ imageId }) => ({ viewerId, imageId, seenAt: now })))
    .onConflictDoUpdate({ target: [impressions.viewerId, impressions.imageId], set: { seenAt: now } })
}
