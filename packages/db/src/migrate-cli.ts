import { createDb } from './client.ts'
import { databaseUrl, loadRootEnv } from './env.ts'
import { migrateDb } from './migrate.ts'

loadRootEnv()
const db = createDb(databaseUrl(), { max: 1 })
await migrateDb(db)
await db.$client.end()
console.log('Migraciones al día.')
