import { HALF_LIFE_DAYS } from '@vizora/shared'
import { sql } from 'drizzle-orm'
import type { Db } from './client.ts'
import { images, settings } from './schema.ts'

const KEY = 'popularity-decay'

/** Desgasta la popularidad una vez al día (UTC), aunque se llame varias. Devuelve si lo hizo. */
export async function decayPopularity(db: Db, now = new Date()): Promise<boolean> {
  const value = { day: now.toISOString().slice(0, 10) }
  return db.transaction(async (tx) => {
    const marked = await tx.insert(settings).values({ key: KEY, value })
      .onConflictDoUpdate({
        target: settings.key, set: { value, updatedAt: now },
        setWhere: sql`${settings.value}->>'day' < ${value.day}`,
      }).returning({ key: settings.key })
    if (!marked.length) return false
    await tx.update(images)
      .set({ popularity: sql`${images.popularity} * power(0.5, 1.0 / ${HALF_LIFE_DAYS}::float8)` })
      .where(sql`${images.popularity} > 0`)
    return true
  })
}
