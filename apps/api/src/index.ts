import { serve } from '@hono/node-server'
import { createAi } from '@vizora/ai'
import { createDb, databaseUrl, loadRootEnv } from '@vizora/db'
import { createStorage } from '@vizora/media'
import { createApp } from './app.ts'
import { readEnv } from './env.ts'

loadRootEnv()
const env = readEnv()
const db = createDb(databaseUrl())
const app = createApp({ db, env, ai: createAi(), storage: createStorage() })
const server = serve({ fetch: app.fetch, port: env.PORT }, ({ port }) => console.log(`API en http://localhost:${port}`))

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => server.close(() => void db.$client.end().then(() => process.exit(0))))
}
