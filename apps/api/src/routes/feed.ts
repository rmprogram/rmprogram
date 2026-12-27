import { eventInputSchema, feedInputSchema, impressionsInputSchema } from '@vizora/shared'
import { createRouter, notReady, valid, type Deps } from '../context.ts'
import { toCards } from '../services/cards.ts'
import { buildFeed } from '../services/feed.ts'

export function feedRoutes({ db, storage }: Deps) {
  return createRouter()
    .post('/feed', valid('json', feedInputSchema), async (c) => {
      const { ids, repeated } = await buildFeed(db, { viewerId: c.get('viewer').id, ...c.req.valid('json') })
      return c.json({ items: await toCards(db, storage, ids, c.get('user')?.id ?? null), repeated })
    })
    .post('/impressions', valid('json', impressionsInputSchema), () => notReady())
    .post('/events', valid('json', eventInputSchema), () => notReady())
}
