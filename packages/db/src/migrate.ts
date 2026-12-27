import { CATEGORIES } from '@vizora/shared'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { fileURLToPath } from 'node:url'
import type { Db } from './client.ts'
import { categories } from './schema.ts'

const migrationsFolder = fileURLToPath(new URL('../migrations', import.meta.url))

/** Aplica las migraciones y crea las categorías que falten. No toca las existentes. */
export async function migrateDb(db: Db): Promise<void> {
  await migrate(db, { migrationsFolder })
  await db.insert(categories)
    .values(CATEGORIES.map((c, position) => ({ ...c, position })))
    .onConflictDoNothing()
}
