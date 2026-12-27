import { getSettings, type Db } from '@vizora/db'
import { sql } from 'drizzle-orm'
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

/** Atiende los pedidos del buscador hasta que llegue la señal de parar. */
export async function runWorker(deps: BotDeps, { signal, idleMs = 2000 }: { signal: AbortSignal; idleMs?: number }): Promise<void> {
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
    } catch (error) {
      // Un pedido que falla o un corte de la base no debe apagar el proceso.
      deps.log?.(`Error del bot: ${(error as Error).message}`)
    }
    if (!worked) await delay(idleMs, undefined, { signal }).catch(() => {})
  }
}
