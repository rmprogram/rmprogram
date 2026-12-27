import type { Page } from '@vizora/shared'
import { ApiError, createRouter, valid, type Deps } from '../context.ts'
import { toCards } from '../services/cards.ts'
import { nextOffset, pageQuerySchema } from '../services/paging.ts'
import { similarImages } from '../services/similar.ts'

export function similarRoutes({ db, storage }: Deps) {
  return createRouter().get('/images/:id/similar', valid('query', pageQuerySchema), async (c) => {
    const { offset, limit } = c.req.valid('query')
    const found = await similarImages(db, { id: c.req.param('id'), offset, limit, viewerId: c.get('viewer').id })
    if (!found) throw new ApiError(404, 'no-existe', 'Esta imagen ya no está disponible.')
    return c.json({
      items: await toCards(db, storage, found.ids, c.get('user')?.id ?? null),
      nextOffset: nextOffset(offset, limit, found.total),
    } satisfies Page)
  })
}
