import { MAX_QUERY_LENGTH, type Board } from '@vizora/shared'
import { z } from 'zod'
import { ApiError, createRouter, requireUser, valid, type Deps } from '../context.ts'
import { toCards } from '../services/cards.ts'
import { CURSOR, listBoards, listFavorites, removeFavorite, saveFavorite } from '../services/favorites.ts'

const query = z.object({
  cursor: z.string().regex(CURSOR).optional(),
  categoria: z.string().max(60).optional(),
  q: z.string().trim().max(MAX_QUERY_LENGTH).optional(),
})

export function favoriteRoutes({ db, storage }: Deps) {
  return createRouter()
    .get('/favorites', requireUser, valid('query', query), async (c) => {
      const userId = c.get('user')!.id
      const { cursor, categoria, q } = c.req.valid('query')
      const { ids, nextCursor } = await listFavorites(db, userId, { cursor, categoryId: categoria, search: q })
      return c.json({ items: await toCards(db, storage, ids, userId), nextCursor })
    })
    .get('/favorites/boards', requireUser, async (c) => {
      const userId = c.get('user')!.id
      const boards = await listBoards(db, userId)
      const cards = new Map((await toCards(db, storage, boards.flatMap((b) => b.covers), userId)).map((card) => [card.id, card]))
      return c.json({
        items: boards.map((board): Board => ({
          ...board, savedAt: new Date(board.savedAt).toISOString(), covers: board.covers.flatMap((id) => cards.get(id) ?? []),
        })),
      })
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
