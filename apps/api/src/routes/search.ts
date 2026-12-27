import { normalizeText } from '@vizora/ai'
import { SEARCH_CREATE_THRESHOLD, type SearchResult } from '@vizora/shared'
import { z } from 'zod'
import { createRouter, valid, type Deps } from '../context.ts'
import { toCards } from '../services/cards.ts'
import { nextOffset, pageQuerySchema } from '../services/paging.ts'
import { cleanQuery, recordSearch, searchImages } from '../services/search.ts'
import { suggest } from '../services/suggest.ts'

const textSchema = z.object({ q: z.string().default('').transform((q) => q.replaceAll('\0', ' ')) })

export function searchRoutes({ db, ai, storage }: Deps) {
  return createRouter()
    .get('/search', valid('query', pageQuerySchema.extend(textSchema.shape)), async (c) => {
      const { q, offset, limit } = c.req.valid('query')
      const viewerId = c.get('viewer').id
      // En la primera página se piden al menos las de la categoría dominante.
      const { ids, total } = await searchImages({ db, ai }, { q, offset, limit: offset ? limit : 40, viewerId })
      if (offset === 0) await recordSearch(db, { viewerId, q, ids, total })
      return c.json({
        items: await toCards(db, storage, ids.slice(0, limit), c.get('user')?.id ?? null),
        nextOffset: nextOffset(offset, limit, total),
        // Crear pide al menos dos letras o números.
        canCreate: normalizeText(cleanQuery(q)).length >= 2 && total < SEARCH_CREATE_THRESHOLD,
      } satisfies SearchResult)
    })
    .get('/search/suggestions', valid('query', textSchema), async (c) => (
      c.json({ items: await suggest(db, c.req.valid('query').q) })
    ))
}
