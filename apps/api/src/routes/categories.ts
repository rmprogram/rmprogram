import { schema } from '@vizora/db'
import type { CategoryItem } from '@vizora/shared'
import { asc, eq } from 'drizzle-orm'
import { createRouter, type Deps } from '../context.ts'

export function categoryRoutes({ db }: Deps) {
  return createRouter().get('/categories', async (c) => {
    const { categories } = schema
    const rows = await db.select({ id: categories.id, name: categories.name }).from(categories)
      .where(eq(categories.active, true)).orderBy(asc(categories.position))
    return c.json({ items: rows.map((r): CategoryItem => ({ ...r, cover: null })) })
  })
}
