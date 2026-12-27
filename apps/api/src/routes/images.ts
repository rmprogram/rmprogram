import { schema } from '@vizora/db'
import type { ImageDetail } from '@vizora/shared'
import { eq } from 'drizzle-orm'
import { ApiError, createRouter, type Deps } from '../context.ts'
import { toCards } from '../services/cards.ts'

export function imageRoutes({ db, storage, env }: Deps) {
  return createRouter().get('/images/:id', async (c) => {
    const { images, categories } = schema
    const id = c.req.param('id')
    const [[card], [extra]] = await Promise.all([
      toCards(db, storage, [id], c.get('user')?.id ?? null),
      db.select({
        description: images.description, tags: images.tags, createdAt: images.createdAt,
        categoryId: categories.id, categoryName: categories.name,
      }).from(images).innerJoin(categories, eq(categories.id, images.categoryId)).where(eq(images.id, id)),
    ])
    if (!card || !extra) throw new ApiError(404, 'no-existe', 'Esta imagen ya no está disponible.')
    return c.json({
      ...card,
      description: extra.description,
      tags: extra.tags,
      category: { id: extra.categoryId, name: extra.categoryName },
      downloadUrl: `${env.PUBLIC_URL}/api/images/${id}/download`,
      shareUrl: `${env.PUBLIC_URL}/i/${id}`,
      createdAt: extra.createdAt.toISOString(),
    } satisfies ImageDetail)
  })
}
