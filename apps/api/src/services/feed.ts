import { schema, type Db } from '@vizora/db'
import { and, desc, eq, notInArray } from 'drizzle-orm'

export type FeedRequest = {
  viewerId: string
  limit: number
  category?: string
  exclude: string[]
  now?: Date
  random?: () => number
}

/** Versión inicial: las más recientes. El área de inicio la reemplaza. */
export async function buildFeed(db: Db, request: FeedRequest): Promise<{ ids: string[]; repeated: boolean }> {
  const { images } = schema
  const rows = await db.select({ id: images.id }).from(images).where(and(
    eq(images.status, 'published'),
    request.category ? eq(images.categoryId, request.category) : undefined,
    request.exclude.length ? notInArray(images.id, request.exclude) : undefined,
  )).orderBy(desc(images.createdAt)).limit(request.limit)
  return { ids: rows.map((r) => r.id), repeated: false }
}
