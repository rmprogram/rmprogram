import { AiError } from '@vizora/ai'
import { getSettings, getSpend, releaseSpend, reserveSpend, schema, settleSpend, type Db, type SpendKind } from '@vizora/db'
import { and, eq } from 'drizzle-orm'

/** Tope extra para una sola corrida (`--max-usd`). */
export type Cap = { maxUsd: number; spentUsd: number }
export type Reservation = { id: string | null; amountUsd: number }

/** Todo el gasto del bot pasa por aquí: aparta antes de llamar y corrige después. */
export function createWallet(db: Db, options: { jobId?: string; ignoreDaily?: boolean; cap?: Cap }) {
  const { jobId, ignoreDaily, cap } = options
  /** Lo apartado en esta corrida, para corregir el tope al saber el costo real. */
  const held = new Map<string, number>()

  function correct(id: string, actualUsd: number) {
    const amount = held.get(id)
    if (cap && amount !== undefined) cap.spentUsd += actualUsd - amount
    held.delete(id)
  }

  async function reserve(kind: SpendKind, amountUsd: number): Promise<Reservation | null> {
    if (amountUsd <= 0) return { id: null, amountUsd: 0 }
    if (cap && cap.spentUsd + amountUsd > cap.maxUsd + 1e-9) return null
    // Se cuenta antes de esperar a la base, para que el tope no se cruce.
    if (cap) cap.spentUsd += amountUsd
    const row = await reserveSpend(db, { kind, amountUsd, jobId, ignoreDaily })
    if (!row) {
      if (cap) cap.spentUsd -= amountUsd
      return null
    }
    held.set(row.id, amountUsd)
    return { id: row.id, amountUsd }
  }

  async function settle(id: string | null, actualUsd: number) {
    if (!id) return
    await settleSpend(db, id, actualUsd)
    correct(id, actualUsd)
  }

  async function release(id: string | null) {
    if (!id) return
    await releaseSpend(db, id)
    correct(id, 0)
  }

  /** La llamada falló: se libera, o se cuenta lo que pudo cobrar. */
  async function fail(reservation: Reservation, error: unknown) {
    const charge = error instanceof AiError ? error.charge : 0
    if (charge === 'unknown') await settle(reservation.id, reservation.amountUsd)
    else if (charge > 0) await settle(reservation.id, charge)
    else await release(reservation.id)
  }

  /** Da por cobrado lo que quedó apartado cuando el proceso se cortó: no se sabe si salió. */
  async function assumeCharged(id: string) {
    await db.update(schema.spend).set({ status: 'settled' })
      .where(and(eq(schema.spend.id, id), eq(schema.spend.status, 'reserved')))
  }

  return {
    reserve, settle, release, fail, assumeCharged,

    /** Cuántas veces cabe `amountUsd`. Orientativo: quien manda es `reserve`. */
    async affordable(amountUsd: number): Promise<number> {
      if (amountUsd <= 0) return Infinity
      const [limits, used] = await Promise.all([getSettings(db), getSpend(db)])
      const left = Math.min(
        limits.monthlyLimitUsd - used.countedUsd,
        ignoreDaily ? Infinity : limits.dailyLimitUsd - used.todayUsd,
        cap ? cap.maxUsd - cap.spentUsd : Infinity,
      )
      return Math.max(0, Math.floor((left + 1e-9) / amountUsd))
    },

    /** Para llamadas que informan su costo. Devuelve null si no hay saldo. */
    async paid<T extends { costUsd: number }>(kind: SpendKind, estimateUsd: number, run: () => Promise<T>): Promise<T | null> {
      const reservation = await reserve(kind, estimateUsd)
      if (!reservation) return null
      let result: T
      try {
        result = await run()
      } catch (error) {
        await fail(reservation, error)
        throw error
      }
      await settle(reservation.id, result.costUsd)
      return result
    },
  }
}
export type Wallet = ReturnType<typeof createWallet>
