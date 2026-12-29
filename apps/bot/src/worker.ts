import { schema } from '@vizora/db'
import { asc, eq } from 'drizzle-orm'
import { setTimeout as delay } from 'node:timers/promises'
import { runJob, type BotDeps } from './pipeline.ts'

/** Pregunta una vez por cada lote enviado. Están pagados, así que la pausa no los frena. */
async function collectBatches(deps: BotDeps): Promise<void> {
  const { generationJobs: jobs } = schema
  const rows = await deps.db.select({ id: jobs.id }).from(jobs).where(eq(jobs.status, 'waiting_batch')).orderBy(asc(jobs.createdAt))
  // Uno que falle no debe frenar a los demás.
  for (const { id } of rows) await runJob(deps, id).catch((error: Error) => deps.log?.(`Trabajo ${id}: ${error.message}`))
}

/** Recoge los lotes que OpenAI va terminando, hasta la señal de parar. Quien los encarga es la corrida diaria. */
export async function runWorker(deps: BotDeps, { signal, everyMs = 5 * 60_000 }: { signal: AbortSignal; everyMs?: number }): Promise<void> {
  while (!signal.aborted) {
    try {
      await collectBatches({ ...deps, signal })
    } catch (error) {
      // Un corte de la base no debe apagar el proceso.
      deps.log?.(`Error del bot: ${(error as Error).message}`)
    }
    await delay(everyMs, undefined, { signal }).catch(() => {})
  }
}
