import { createDb, databaseUrl, loadRootEnv } from '@vizora/db'
import { createStorage } from '@vizora/media'
import { parseArgs } from 'node:util'
import { seedDemo } from './seed-demo.ts'

loadRootEnv()
const { positionals: [command], values } = parseArgs({
  allowPositionals: true,
  options: { count: { type: 'string' } },
})
const db = createDb(databaseUrl())
const storage = createStorage()

try {
  switch (command) {
    case 'seed-demo': {
      const made = await seedDemo({ db, storage }, Number(values.count ?? 240))
      console.log(`${made} imágenes de muestra creadas.`)
      break
    }
    case 'worker':
      // Pendiente: atender los pedidos que llegan del buscador.
      await new Promise(() => setInterval(() => {}, 60_000))
      break
    default:
      console.error('Uso: pnpm bot seed-demo --count 240')
      process.exitCode = 1
  }
} finally {
  await db.$client.end()
}
