import { createAi } from '@vizora/ai'
import { createDb, databaseUrl, loadRootEnv, repoRoot } from '@vizora/db'
import { createStorage } from '@vizora/media'
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { clearDemo } from './clear-demo.ts'
import { runCompare } from './compare.ts'
import { runDaily, runLoad } from './daily.ts'
import type { BotDeps } from './pipeline.ts'
import { seedDemo } from './seed-demo.ts'
import { runWorker } from './worker.ts'

const USAGE = `Uso:
  pnpm bot daily
  pnpm bot worker
  pnpm bot load --count 240 [--categories unas,autos] [--max-usd 3]
  pnpm bot compare [--max-usd 2]
  pnpm bot seed-demo --count 240
  pnpm bot clear-demo`

loadRootEnv()
const { positionals: [command], values } = parseArgs({
  allowPositionals: true,
  options: { count: { type: 'string' }, categories: { type: 'string' }, 'max-usd': { type: 'string' } },
})

/** Un número mal escrito no puede convertirse en un gasto sin tope. */
function numberOption(name: 'count' | 'max-usd', integer = false): number | undefined {
  const text = values[name]
  if (text === undefined) return undefined
  const value = Number(text)
  if (!(value > 0) || (integer && !Number.isInteger(value))) throw new Error(`--${name} debe ser un número mayor que cero.`)
  return value
}

const db = createDb(databaseUrl())
const storage = createStorage()
const stop = new AbortController()
// La primera señal termina con orden; una segunda corta sin esperar.
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => stop.abort())

try {
  const bot = (): BotDeps => {
    const ai = createAi()
    return {
      db, storage, ai, signal: stop.signal, log: (message) => console.log(message),
      // Los lotes de mentira solo viven en este proceso; los de OpenAI los recoge el que queda encendido.
      waitForBatch: ai.name === 'fake',
      pollMs: Number(process.env.BOT_BATCH_POLL_MS) || 30_000,
    }
  }
  switch (command) {
    case 'seed-demo': {
      const made = await seedDemo({ db, storage }, numberOption('count', true) ?? 240)
      console.log(`${made} imágenes de muestra creadas.`)
      break
    }
    case 'clear-demo':
      console.log(`${await clearDemo({ db, storage })} imágenes de muestra borradas.`)
      break
    case 'daily':
      await runDaily(bot())
      break
    case 'worker': {
      console.log('Bot encendido.')
      await runWorker(bot(), { signal: stop.signal })
      break
    }
    case 'load': {
      const count = numberOption('count', true)
      if (!count) throw new Error(USAGE)
      const categories = values.categories?.split(',').map((c) => c.trim()).filter(Boolean)
      const result = await runLoad({ ...bot(), waitForBatch: true }, { count, categories, maxUsd: numberOption('max-usd') })
      console.log(`${result.made} imágenes publicadas. Estado: ${result.status}.${result.error ? ` ${result.error}` : ''}`)
      if (result.status === 'failed') process.exitCode = 1
      break
    }
    case 'compare': {
      const outDir = resolve(repoRoot, 'var/compare', new Date().toISOString().replace(/[:.]/g, '-'))
      await runCompare(bot(), { maxUsd: numberOption('max-usd') ?? 2, outDir })
      console.log(`Resultados en ${outDir}`)
      break
    }
    default:
      console.error(USAGE)
      process.exitCode = 1
  }
} catch (error) {
  console.error((error as Error).message)
  process.exitCode = 1
} finally {
  await db.$client.end()
}
