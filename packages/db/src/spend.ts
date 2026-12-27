import { and, eq, gte, ne, sql } from 'drizzle-orm'
import type { Db, DbOrTx } from './client.ts'
import { spend } from './schema.ts'
import { getSettings } from './settings.ts'

/** Número fijo para que dos reservas no se calculen a la vez. */
const SPEND_LOCK = 727_001

export type SpendKind = 'image' | 'text' | 'embedding'
/** `countedUsd` es lo que se compara con el límite: el mes, o todo lo gastado durante la prueba. */
export type SpendTotals = { todayUsd: number; monthUsd: number; countedUsd: number }

/** Gasto reservado y confirmado. Los días y meses se cuentan en UTC. */
export async function getSpend(db: DbOrTx, now = new Date()): Promise<SpendTotals> {
  const day = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
  const month = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))
  const { trial } = await getSettings(db)
  const [row] = await db.select({
    today: sql<string>`coalesce(sum(${spend.amountUsd}) filter (where ${gte(spend.createdAt, day)}), 0)`,
    month: sql<string>`coalesce(sum(${spend.amountUsd}) filter (where ${gte(spend.createdAt, month)}), 0)`,
    counted: sql<string>`coalesce(sum(${spend.amountUsd}), 0)`,
  }).from(spend).where(and(ne(spend.status, 'released'), trial ? undefined : gte(spend.createdAt, month)))
  return { todayUsd: Number(row!.today), monthUsd: Number(row!.month), countedUsd: Number(row!.counted) }
}

/**
 * Aparta saldo antes de llamar a la API. Devuelve null si no alcanza.
 * `ignoreDaily` es para cargas pedidas a mano; el límite del mes o de la prueba siempre rige.
 */
export async function reserveSpend(
  db: Db,
  input: { kind: SpendKind; amountUsd: number; jobId?: string; ignoreDaily?: boolean },
): Promise<{ id: string } | null> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(${SPEND_LOCK})`)
    const [limits, used] = [await getSettings(tx), await getSpend(tx)]
    // Margen para el redondeo de los decimales, muy por debajo de una imagen.
    const fits = (total: number, limit: number) => total + input.amountUsd <= limit + 1e-9
    if (!fits(used.countedUsd, limits.monthlyLimitUsd)) return null
    if (!input.ignoreDaily && !fits(used.todayUsd, limits.dailyLimitUsd)) return null
    const [row] = await tx.insert(spend)
      .values({ kind: input.kind, amountUsd: input.amountUsd, jobId: input.jobId })
      .returning({ id: spend.id })
    return row ?? null
  })
}

/** Cambia lo apartado por el costo real. */
export async function settleSpend(db: DbOrTx, id: string, actualUsd: number): Promise<void> {
  await db.update(spend).set({ status: 'settled', amountUsd: actualUsd }).where(eq(spend.id, id))
}

/** Devuelve el saldo si la llamada no llegó a cobrarse. */
export async function releaseSpend(db: DbOrTx, id: string): Promise<void> {
  await db.update(spend).set({ status: 'released' }).where(and(eq(spend.id, id), eq(spend.status, 'reserved')))
}
