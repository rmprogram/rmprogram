import { eventInputSchema, feedInputSchema, impressionsInputSchema } from '@vizora/shared'
import { schema } from '@vizora/db'
import { eq } from 'drizzle-orm'
import { createRouter, valid, type Deps } from '../context.ts'
import { toCards } from '../services/cards.ts'
import { recordEvent, recordImpressions } from '../services/events.ts'
import { buildFeed } from '../services/feed.ts'

export function feedRoutes({ db, storage }: Deps) {
  return createRouter()
    .post('/feed', valid('json', feedInputSchema), async (c) => {
      const { ids, repeated } = await buildFeed(db, { viewerId: c.get('viewer').id, ...c.req.valid('json') })
      return c.json({ items: await toCards(db, storage, ids, c.get('user')?.id ?? null), repeated })
    })
    .post('/impressions', valid('json', impressionsInputSchema), async (c) => {
      await recordImpressions(db, c.get('viewer').id, c.req.valid('json').imageIds)
      return c.body(null, 204)
    })
    .post('/events', valid('json', eventInputSchema), async (c) => {
      const { kind, imageId } = c.req.valid('json')
      // Una imagen borrada entretanto no es un error para quien la miraba.
      const [image] = await db.select({ id: schema.images.id }).from(schema.images).where(eq(schema.images.id, imageId))
      if (image) await recordEvent(db, { viewerId: c.get('viewer').id, kind, imageId })
      return c.body(null, 204)
    })
}
