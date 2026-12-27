import { decayPopularity, getSettings, schema } from '@vizora/db'
import { TRIAL_CATEGORY_IDS } from '@vizora/shared'
import { and, eq, gte, inArray, or } from 'drizzle-orm'
import { createJob, runJob, unfinishedBatchJobs, type BotDeps } from './pipeline.ts'
import { createWallet } from './wallet.ts'

export const DAILY_IMAGES = 40

/** Imágenes ya encargadas por las corridas diarias de hoy (UTC). */
async function plannedToday(deps: BotDeps): Promise<number> {
  const { generationJobs: jobs, generationItems: items } = schema
  const today = new Date(new Date().toISOString().slice(0, 10))
  const rows = await deps.db.select({ id: items.id }).from(items)
    .innerJoin(jobs, eq(jobs.id, items.jobId))
    .where(and(eq(jobs.kind, 'daily'), gte(jobs.createdAt, today), or(
      inArray(items.status, ['submitted', 'done']),
      // Lo que quedó sin mandar en un trabajo ya cerrado no se va a crear.
      and(eq(items.status, 'pending'), inArray(jobs.status, ['pending', 'running', 'waiting_batch'])),
    )))
  return rows.length
}

/** Recoge lo de días anteriores y envía el lote de hoy. */
export async function runDaily(deps: BotDeps): Promise<void> {
  await decayPopularity(deps.db)
  for (const id of await unfinishedBatchJobs(deps.db)) {
    // Uno que falle no debe frenar a los demás ni al de hoy.
    await runJob(deps, id).catch((error: Error) => deps.log?.(`Trabajo ${id}: ${error.message}`))
  }
  if (deps.signal?.aborted || (await getSettings(deps.db)).botPaused) return
  const planned = await plannedToday(deps)
  if (planned >= DAILY_IMAGES) return
  // Si hoy ya se creó algo y no queda saldo, no hace falta anotar otro trabajo.
  if (planned && !(await createWallet(deps.db, {}).affordable(deps.ai.estimateImageUsd('batch')))) return
  await runJob(deps, await createJob(deps.db, { kind: 'daily', requested: DAILY_IMAGES - planned }))
}

/** Carga pedida a mano: salta el límite del día, nunca el del mes. */
export async function runLoad(
  deps: BotDeps,
  { count, categories = [...TRIAL_CATEGORY_IDS], maxUsd }: { count: number; categories?: string[]; maxUsd?: number },
): Promise<{ status: string; made: number; error: string | null }> {
  const known = new Set((await deps.db.select({ id: schema.categories.id }).from(schema.categories)).map((c) => c.id))
  const unknown = categories.filter((id) => !known.has(id))
  if (unknown.length) throw new Error(`No existen estas categorías: ${unknown.join(', ')}`)
  const id = await createJob(deps.db, { kind: 'load', requested: count, query: categories.join(',') })
  await runJob({ ...deps, manualLoad: true, ...(maxUsd !== undefined && { cap: { maxUsd, spentUsd: 0 } }) }, id)
  const [job] = await deps.db.select().from(schema.generationJobs).where(eq(schema.generationJobs.id, id))
  const items = await deps.db.select({ status: schema.generationItems.status })
    .from(schema.generationItems).where(eq(schema.generationItems.jobId, id))
  return { status: job!.status, made: items.filter((i) => i.status === 'done').length, error: job!.error }
}
