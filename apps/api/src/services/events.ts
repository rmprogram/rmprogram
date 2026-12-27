import { schema, type DbOrTx } from '@vizora/db'
import { EVENT_POINTS, type EventKind } from '@vizora/shared'

export type NewEvent = {
  viewerId: string
  kind: EventKind
  imageId?: string
  categoryId?: string
  now?: Date
}

/** Suma puntos a los gustos de una persona. */
export async function recordEvent(db: DbOrTx, { viewerId, kind, imageId, categoryId, now }: NewEvent): Promise<void> {
  await db.insert(schema.events).values({
    viewerId, kind, imageId, categoryId, points: EVENT_POINTS[kind], ...(now && { createdAt: now }),
  })
}
