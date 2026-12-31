import { schema, type Db, type DbOrTx } from '@vizora/db'
import { and, eq, isNull, sql } from 'drizzle-orm'
import { randomUUID } from 'node:crypto'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const { viewers, visits, events, impressions, searches, reports } = schema

/** Visitante sin cuenta con ese identificador. */
const anonymous = (id: string) => and(eq(viewers.id, id), isNull(viewers.userId))

/**
 * Dice quién es el visitante. Uno nuevo recibe un identificador, pero no se guarda hasta que haga
 * algo (`ensureViewer`): así los robots no llenan la base. Nunca presta sin sesión el de una cuenta.
 */
export async function resolveViewer(
  db: Db,
  { headerId, userId }: { headerId?: string; userId?: string },
): Promise<{ id: string }> {
  const guest = headerId && UUID.test(headerId) ? headerId.toLowerCase() : undefined
  if (userId) {
    const own = await accountViewer(db, userId)
    if (guest && guest !== own.id) await merge(db, guest, own.id)
    return own
  }
  if (guest) {
    const [known] = await db.select({ userId: viewers.userId }).from(viewers).where(eq(viewers.id, guest))
    if (!known?.userId) return { id: guest }
  }
  return { id: randomUUID() }
}

/** Guarda al visitante antes de anotar algo suyo. */
export async function ensureViewer(db: DbOrTx, id: string): Promise<void> {
  await db.insert(viewers).values({ id }).onConflictDoNothing()
}

async function accountViewer(db: DbOrTx, userId: string): Promise<{ id: string }> {
  const find = () => db.select({ id: viewers.id }).from(viewers).where(eq(viewers.userId, userId))
  const [known] = await find()
  if (known) return known
  await db.insert(viewers).values({ userId }).onConflictDoNothing()
  const [created] = await find()
  return created!
}

/** Pasa el historial de un visitante sin cuenta al de la cuenta y lo borra. */
async function merge(db: Db, guestId: string, ownId: string): Promise<void> {
  const [exists] = await db.select({ id: viewers.id }).from(viewers).where(anonymous(guestId))
  if (!exists) return

  await db.transaction(async (tx) => {
    // El bloqueo hace que solo una petición una a este visitante; las demás ya no lo encuentran.
    const [guest] = await tx.select({ topics: viewers.topics }).from(viewers).where(anonymous(guestId)).for('update')
    if (!guest) return

    await tx.update(visits).set({ viewerId: ownId }).where(eq(visits.viewerId, guestId))
    await tx.update(events).set({ viewerId: ownId }).where(eq(events.viewerId, guestId))
    await tx.update(searches).set({ viewerId: ownId }).where(eq(searches.viewerId, guestId))
    // En orden fijo para que dos uniones a la misma cuenta no se bloqueen entre sí.
    await tx.execute(sql`
      insert into ${impressions} (viewer_id, image_id, seen_at)
      select ${ownId}::uuid, image_id, seen_at from ${impressions} where viewer_id = ${guestId} order by image_id
      on conflict (viewer_id, image_id) do update set seen_at = greatest(impressions.seen_at, excluded.seen_at)`)
    await tx.execute(sql`
      insert into ${reports} (image_id, viewer_id, reason, created_at, resolved_at)
      select image_id, ${ownId}::uuid, reason, created_at, resolved_at from ${reports}
      where viewer_id = ${guestId} order by image_id
      on conflict (image_id, viewer_id) do nothing`)
    if (guest.topics.length) {
      await tx.update(viewers).set({ topics: guest.topics })
        .where(and(eq(viewers.id, ownId), sql`cardinality(${viewers.topics}) = 0`))
    }
    // Sus vistas y reportes originales se borran en cascada.
    await tx.delete(viewers).where(eq(viewers.id, guestId))
  })
}
