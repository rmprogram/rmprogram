import { z } from 'zod'
import { ApiError, createRouter, requireUser, valid, type Deps } from '../context.ts'
import { toCards } from '../services/cards.ts'
import { CURSOR, listFavorites, removeFavorite, saveFavorite } from '../services/favorites.ts'

const query = z.object({ cursor: z.string().regex(CURSOR).optional() })

export function favoriteRoutes({ db, storage }: Deps) {
  return createRouter()
    .get('/favorites', requireUser, valid('query', query), async (c) => {
      const userId = c.get('user')!.id
      const { ids, nextCursor } = await listFavorites(db, userId, c.req.valid('query').cursor)
      return c.json({ items: await toCards(db, storage, ids, userId), nextCursor })
    })
    .put('/favorites/:imageId', requireUser, async (c) => {
      const saved = await saveFavorite(db, {
        userId: c.get('user')!.id, viewerId: c.get('viewer').id, imageId: c.req.param('imageId'),
      })
      if (!saved) throw new ApiError(404, 'no-existe', 'Esta imagen ya no está disponible.')
      return c.json({ saved: true })
    })
    .delete('/favorites/:imageId', requireUser, async (c) => {
      await removeFavorite(db, { userId: c.get('user')!.id, imageId: c.req.param('imageId') })
      return c.json({ saved: false })
    })
}
