import { schema } from '@vizora/db'
import type { CategoryItem } from '@vizora/shared'
import { asc, desc, eq, sql } from 'drizzle-orm'
import { createRouter, type Deps } from '../context.ts'
import { toCards } from '../services/cards.ts'
import { visible } from '../services/search.ts'

/** Casi negra: los tres canales del color que más ocupa están por debajo de 64. En chico no se distingue nada. */
const nearBlack = sql`${schema.images.color} ~ '^#([0-3].){3}$'`

export function categoryRoutes({ db, storage }: Deps) {
  return createRouter().get('/categories', async (c) => {
    const { categories, images } = schema
    const [rows, covers] = await Promise.all([
      db.select({ id: categories.id, name: categories.name }).from(categories)
        .where(eq(categories.active, true)).orderBy(asc(categories.position)),
      // Una portada por categoría: que se vea, y entre esas la más popular y luego la más reciente.
      db.selectDistinctOn([images.categoryId], { id: images.id, categoryId: images.categoryId }).from(images)
        .innerJoin(categories, eq(categories.id, images.categoryId))
        .where(visible)
        .orderBy(images.categoryId, asc(nearBlack), desc(images.popularity), desc(images.createdAt), asc(images.id)),
    ])
    const cards = await toCards(db, storage, covers.map((r) => r.id), c.get('user')?.id ?? null)
    const byId = new Map(cards.map((card) => [card.id, card]))
    const coverOf = new Map(covers.map((r) => [r.categoryId, byId.get(r.id)]))
    const items = rows.map((r): CategoryItem => ({ ...r, cover: coverOf.get(r.id) ?? null }))
    // Las que aún no tienen imágenes no se muestran, salvo que la galería entera esté vacía.
    return c.json({ items: covers.length ? items.filter((item) => item.cover) : items })
  })
}
