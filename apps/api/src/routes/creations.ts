import { getSettings, schema } from '@vizora/db'
import {
  creationInputSchema, CREATIONS_PER_DAY, IMAGES_PER_CREATION, type Creation,
} from '@vizora/shared'
import { and, asc, count, eq, gte, isNotNull, ne, sql } from 'drizzle-orm'
import { ApiError, createRouter, requireUser, valid, type Deps } from '../context.ts'
import { toCards } from '../services/cards.ts'

const { generationJobs: jobs, generationItems: items } = schema
type Job = typeof jobs.$inferSelect

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const MESSAGES: Partial<Record<Creation['status'], string>> = {
  rejected: 'No podemos crear imágenes de eso. Prueba con otra idea.',
  budget: 'Por ahora ya no podemos crear más imágenes. Inténtalo más tarde.',
  failed: 'No pudimos crear las imágenes. Inténtalo otra vez.',
}

export function creationRoutes(deps: Deps) {
  const { db, ai, storage } = deps

  async function present(job: Job, userId: string): Promise<Creation> {
    // Para quien pregunta, esperar un lote es seguir creando.
    const status = job.status === 'waiting_batch' ? 'running' : job.status
    const rows = status === 'done'
      ? await db.select({ imageId: items.imageId }).from(items)
        .where(and(eq(items.jobId, job.id), isNotNull(items.imageId))).orderBy(asc(items.createdAt))
      : []
    return {
      id: job.id,
      status,
      items: await toCards(db, storage, rows.map((r) => r.imageId!), userId),
      message: MESSAGES[status] ?? null,
    }
  }

  return createRouter()
    .post('/creations', requireUser, valid('json', creationInputSchema), async (c) => {
      const user = c.get('user')!
      const { query } = c.req.valid('json')
      if ((await getSettings(db)).botPaused) {
        throw new ApiError(503, 'bot-en-pausa', 'La creación de imágenes está en pausa. Inténtalo más tarde.')
      }
      const { allowed } = await ai.moderate({ text: query })
      const job = await db.transaction(async (tx) => {
        // Uno por persona a la vez, para que varios toques juntos no salten el máximo.
        await tx.execute(sql`select pg_advisory_xact_lock(727003, hashtext(${user.id}))`)
        const today = new Date(new Date().toISOString().slice(0, 10))
        const [used] = await tx.select({ total: count() }).from(jobs).where(and(
          eq(jobs.requestedBy, user.id), eq(jobs.kind, 'search'), gte(jobs.createdAt, today),
          // Lo que no llegó a crear por filtro o por límite no gasta el cupo.
          ne(jobs.status, 'rejected'), ne(jobs.status, 'budget'),
        ))
        if (allowed && used!.total >= CREATIONS_PER_DAY) {
          throw new ApiError(429, 'limite-diario', `Ya usaste tus ${CREATIONS_PER_DAY} creaciones de hoy. Vuelve mañana.`)
        }
        const [row] = await tx.insert(jobs).values({
          kind: 'search', query, requestedBy: user.id, requested: IMAGES_PER_CREATION,
          status: allowed ? 'pending' : 'rejected',
        }).returning()
        return row!
      })
      return c.json(await present(job, user.id), 201)
    })
    .get('/creations/:id', requireUser, async (c) => {
      const userId = c.get('user')!.id
      const id = c.req.param('id')
      const [job] = UUID.test(id)
        ? await db.select().from(jobs).where(and(eq(jobs.id, id), eq(jobs.requestedBy, userId), eq(jobs.kind, 'search')))
        : []
      if (!job) throw new ApiError(404, 'no-existe', 'No encontramos ese pedido.')
      return c.json(await present(job, userId))
    })
}
