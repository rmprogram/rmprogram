import { schema, type Db } from '@vizora/db'
import { topicsInputSchema, type Me } from '@vizora/shared'
import { eq } from 'drizzle-orm'
import type { Context } from 'hono'
import { createRouter, valid, type AppEnv, type Deps } from '../context.ts'
import { ensureViewer } from '../services/viewer.ts'

const { categories, viewers } = schema

/** Deja solo categorías activas, sin repetir y en el orden elegido. */
async function activeTopics(db: Db, topics: string[]): Promise<string[]> {
  if (!topics.length) return []
  const rows = await db.select({ id: categories.id }).from(categories).where(eq(categories.active, true))
  const active = new Set(rows.map((r) => r.id))
  return [...new Set(topics)].filter((id) => active.has(id))
}

export function meRoutes({ db }: Deps) {
  const respond = async (c: Context<AppEnv>, topics: string[]) => c.json({
    viewerId: c.get('viewer').id, user: c.get('user'), topics: await activeTopics(db, topics),
  } satisfies Me)

  return createRouter()
    .get('/me', async (c) => {
      const [row] = await db.select({ topics: viewers.topics }).from(viewers).where(eq(viewers.id, c.get('viewer').id))
      return respond(c, row?.topics ?? [])
    })
    .put('/me/topics', valid('json', topicsInputSchema), async (c) => {
      const topics = await activeTopics(db, c.req.valid('json').topics)
      await ensureViewer(db, c.get('viewer').id)
      await db.update(viewers).set({ topics }).where(eq(viewers.id, c.get('viewer').id))
      return respond(c, topics)
    })
}
