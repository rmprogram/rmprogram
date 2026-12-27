import { repoRoot } from '@vizora/db'
import { resolve } from 'node:path'
import { createR2Storage } from './r2.ts'
import { createLocalStorage, type Storage } from './storage.ts'

export * from './r2.ts'
export * from './storage.ts'
export * from './ingest.ts'
export * from './preview.ts'

const R2_VARIABLES = ['R2_ENDPOINT', 'R2_BUCKET', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY'] as const

/** R2 si están sus cuatro variables. Si no hay ninguna, una carpeta local. */
export function createStorage(env: Record<string, string | undefined> = process.env): Storage {
  const baseUrl = `${(env.PUBLIC_URL ?? '').replace(/\/$/, '')}/files`
  const missing = R2_VARIABLES.filter((name) => !env[name])
  if (missing.length === R2_VARIABLES.length) return createLocalStorage(resolve(repoRoot, env.MEDIA_DIR ?? 'var/media'), baseUrl)
  if (missing.length) throw new Error(`Para usar R2 falta: ${missing.join(', ')}`)
  return createR2Storage({
    endpoint: env.R2_ENDPOINT!, bucket: env.R2_BUCKET!,
    accessKeyId: env.R2_ACCESS_KEY_ID!, secretAccessKey: env.R2_SECRET_ACCESS_KEY!,
  }, baseUrl)
}
