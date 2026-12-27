import { eq } from 'drizzle-orm'
import type { DbOrTx } from './client.ts'
import { settings } from './schema.ts'

export type Settings = {
  monthlyLimitUsd: number
  dailyLimitUsd: number
  botPaused: boolean
  /** Durante la prueba el límite es el total gastado y no se renueva con el mes. */
  trial: boolean
}

/** Arranque de prueba: 5 USD en total. Termina cuando el dueño sube el límite desde el panel. */
export const DEFAULT_SETTINGS: Settings = { monthlyLimitUsd: 5, dailyLimitUsd: 0.65, botPaused: false, trial: true }

const KEY = 'bot'

export async function getSettings(db: DbOrTx): Promise<Settings> {
  const [row] = await db.select().from(settings).where(eq(settings.key, KEY))
  return { ...DEFAULT_SETTINGS, ...(row?.value as Partial<Settings> | undefined) }
}

export async function updateSettings(db: DbOrTx, patch: Partial<Settings>): Promise<Settings> {
  const value = { ...(await getSettings(db)), ...patch }
  await db.insert(settings).values({ key: KEY, value })
    .onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: new Date() } })
  return value
}
