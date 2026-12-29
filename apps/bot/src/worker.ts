import { getSettings, schema, type Db } from '@vizora/db'
import { asc, eq, sql } from 'drizzle-orm'
import { setTimeout as delay } from 'node:timers/promises'
import { runJob, type BotDeps } from './pipeline.ts'

/** Toma la búsqueda pendiente más antigua, o una abandonada hace 10 minutos. */
export async function claimSearchJob(db: Db): Promise<string | null> {
  const { rows } = await db.execute<{ id: string }>(sql`
    update generation_jobs set status = 'running', updated_at = now()
    where id = (
      select id from generation_jobs
      where kind = 'search'
        and (status = 'pending' or (status = 'running' and updated_at < now() - interval '10 minutes'))
      order by created_at limit 1
      for update skip locked
    )
    returning id`)
  return rows[0]?.id ?? null
}

/** Pregunta una vez por cada lote enviado. Los que ya estén se publican; están pagados, así que la pausa no los frena. */
async function collectBatches(deps: BotDeps): Promise<void> {
  const { generationJobs: jobs } = schema
  const rows = await deps.db.select({ id: jobs.id }).from(jobs).where(eq(jobs.status, 'waiting_batch')).orderBy(asc(jobs.createdAt))
  // Uno que falle no debe frenar a los demás.
  for (const { id } of rows) await runJob(deps, id).catch((error: Error) => deps.log?.(`Trabajo ${id}: ${error.message}`))
}

type WorkerOptions = { signal: AbortSignal; idleMs?: number; collectMs?: number }

/** Atiende los pedidos del buscador y publica los lotes que van llegando, hasta la señal de parar. */
export async function runWorker(deps: BotDeps, { signal, idleMs = 2000, collectMs = 5 * 60_000 }: WorkerOptions): Promise<void> {
  let nextCollect = 0
  while (!signal.aborted) {
    let worked = false
    try {
      if (!(await getSettings(deps.db)).botPaused) {
        const id = await claimSearchJob(deps.db)
        if (id) {
          await runJob({ ...deps, signal }, id)
          worked = true
        }
      }
      // Un pedido del buscador tiene a alguien esperando: los lotes van cuando no hay ninguno.
      if (!worked && Date.now() >= nextCollect) {
        nextCollect = Date.now() + collectMs
        await collectBatches({ ...deps, signal })
      }
    } catch (error) {
      // Un pedido que falla o un corte de la base no debe apagar el proceso.
      deps.log?.(`Error del bot: ${(error as Error).message}`)
    }
    if (!worked) await delay(idleMs, undefined, { signal }).catch(() => {})
  }
}
