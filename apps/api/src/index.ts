import { serve } from '@hono/node-server'
import { createAi } from '@vizora/ai'
import { createDb, databaseUrl, loadRootEnv } from '@vizora/db'
import { createStorage } from '@vizora/media'
import { createApp } from './app.ts'
import { readEnv } from './env.ts'
import { useMailKey } from './services/mailer.ts'

loadRootEnv()
const env = readEnv()
const db = createDb(databaseUrl())
const app = createApp({ db, env, ai: createAi(), storage: createStorage() })
const server = serve({ fetch: app.fetch, port: env.PORT }, ({ port }) => console.log(`API en http://localhost:${port}`))

// Al arrancar y una vez al día. `unref` para no retrasar el apagado.
const checkMail = () => useMailKey(env).then(
  () => env.BREVO_API_KEY && console.log('Correos: la clave de Brevo funciona.'),
  (error) => console.error('Correos: la clave de Brevo no respondió bien.', error),
)
void checkMail()
setInterval(checkMail, 24 * 60 * 60 * 1000).unref()

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => server.close(() => void db.$client.end().then(() => process.exit(0))))
}
