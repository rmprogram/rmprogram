import { repoRoot } from '@vizora/db'
import { resolve } from 'node:path'
import { createLocalStorage, type Storage } from './storage.ts'

export * from './storage.ts'
export * from './ingest.ts'
export * from './preview.ts'

export function createStorage(env: Record<string, string | undefined> = process.env): Storage {
  return createLocalStorage(resolve(repoRoot, env.MEDIA_DIR ?? 'var/media'), `${(env.PUBLIC_URL ?? '').replace(/\/$/, '')}/files`)
}
