import { schema, type Db } from '@vizora/db'
import { and, eq, isNull } from 'drizzle-orm'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Encuentra o crea al visitante. Nunca acepta sin sesión el visitante de una cuenta. */
export async function resolveViewer(
  db: Db,
  { headerId, userId }: { headerId?: string; userId?: string },
): Promise<{ id: string }> {
  const { viewers } = schema
  if (userId) {
    await db.insert(viewers).values({ userId }).onConflictDoNothing()
    const [own] = await db.select({ id: viewers.id }).from(viewers).where(eq(viewers.userId, userId))
    return own!
  }
  if (headerId && UUID.test(headerId)) {
    const [known] = await db.select({ id: viewers.id }).from(viewers)
      .where(and(eq(viewers.id, headerId), isNull(viewers.userId)))
    if (known) return known
  }
  const [created] = await db.insert(viewers).values({}).returning({ id: viewers.id })
  return created!
}
