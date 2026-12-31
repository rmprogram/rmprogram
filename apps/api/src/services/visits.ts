import { schema, type Db } from '@vizora/db'
import { and, desc, eq, gt } from 'drizzle-orm'
import { ensureViewer } from './viewer.ts'

/** Sin señales durante este rato, la siguiente entrada es otra visita. */
const SAME_VISIT_MS = 30 * 60 * 1000
/** Buscadores, vistas previas de enlaces y navegadores automáticos. "Cubot" es una marca de teléfonos. */
const ROBOT = /(?<!cu)bot|crawl|spider|slurp|headless|lighthouse|facebookexternalhit|preview/i

export const isRobot = (agent: string | undefined) => !agent || ROBOT.test(agent)

export async function recordVisit(
  db: Db, { viewerId, source, now = new Date() }: { viewerId: string; source: 'web' | 'app'; now?: Date },
): Promise<void> {
  const { viewers, visits } = schema
  await db.transaction(async (tx) => {
    await ensureViewer(tx, viewerId)
    // Dos pestañas que abren a la vez son una sola visita.
    await tx.select({ id: viewers.id }).from(viewers).where(eq(viewers.id, viewerId)).for('update')
    const [current] = await tx.select({ id: visits.id }).from(visits)
      .where(and(eq(visits.viewerId, viewerId), gt(visits.lastSeenAt, new Date(now.getTime() - SAME_VISIT_MS))))
      .orderBy(desc(visits.lastSeenAt)).limit(1)
    if (current) await tx.update(visits).set({ lastSeenAt: now }).where(eq(visits.id, current.id))
    else await tx.insert(visits).values({ viewerId, source, startedAt: now, lastSeenAt: now })
  })
}
