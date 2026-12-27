import type { AiProvider } from '@vizora/ai'
import { releaseSpend, reserveSpend, settleSpend, type Db } from '@vizora/db'

const MAX_CACHED = 500
const TIMEOUT_MS = 3000
/** Cota alta de lo que cuesta el vector de 100 letras con text-embedding-3-small. */
const ESTIMATE_USD = 0.00001

const caches = new WeakMap<AiProvider, Map<string, Promise<number[] | null>>>()

async function embed(db: Db, ai: AiProvider, text: string): Promise<number[] | null> {
  // El de mentira no cuesta: apartar saldo solo llenaría la tabla de gasto.
  if (ai.name !== 'openai') return (await ai.embed([text])).vectors[0] ?? null

  // El límite del día es para las imágenes: si el bot ya lo gastó, el buscador debe seguir entendiendo.
  const reserved = await reserveSpend(db, { kind: 'embedding', amountUsd: ESTIMATE_USD, ignoreDaily: true })
  if (!reserved) return null
  let result
  try {
    result = await ai.embed([text])
  } catch (error) {
    await releaseSpend(db, reserved.id)
    throw error
  }
  // La tabla guarda millonésimas: se redondea hacia arriba para no anotar cero.
  await settleSpend(db, reserved.id, Math.ceil(result.costUsd * 1e6) / 1e6)
  return result.vectors[0] ?? null
}

/**
 * Significado de una búsqueda, recordado para no pagarlo dos veces.
 * Devuelve null si no hay saldo, el servicio falla o tarda: se busca solo por palabras.
 */
export async function queryVector(db: Db, ai: AiProvider, text: string): Promise<number[] | null> {
  const cache = caches.get(ai) ?? new Map<string, Promise<number[] | null>>()
  caches.set(ai, cache)
  const key = text.toLowerCase()

  let pending = cache.get(key)
  if (pending) {
    cache.delete(key)
  } else {
    pending = embed(db, ai, text).catch((error: unknown) => {
      console.error('Significado de la búsqueda:', error instanceof Error ? error.message : error)
      return null
    })
    void pending.then((vector) => { if (!vector) cache.delete(key) })
  }
  cache.set(key, pending)
  if (cache.size > MAX_CACHED) cache.delete(cache.keys().next().value!)

  let timer: NodeJS.Timeout | undefined
  const timeout = new Promise<null>((resolve) => { timer = setTimeout(resolve, TIMEOUT_MS, null) })
  return Promise.race([pending, timeout]).finally(() => clearTimeout(timer))
}
