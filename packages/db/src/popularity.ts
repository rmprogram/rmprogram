import { HALF_LIFE_DAYS } from '@vizora/shared'
import { gt, sql } from 'drizzle-orm'
import type { DbOrTx } from './client.ts'
import { images } from './schema.ts'

/** El bot la llama una vez al día: así la popularidad pierde la mitad cada 14 días. */
export async function decayPopularity(db: DbOrTx): Promise<void> {
  const factor = 0.5 ** (1 / HALF_LIFE_DAYS)
  await db.update(images).set({ popularity: sql`${images.popularity} * ${factor}::float8` })
    .where(gt(images.popularity, 0))
}
