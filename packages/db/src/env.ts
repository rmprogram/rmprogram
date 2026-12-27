import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

export const repoRoot = fileURLToPath(new URL('../../../', import.meta.url))

/** Carga el .env de la raíz. Lo que ya está en el entorno tiene prioridad. */
export function loadRootEnv(): void {
  const file = `${repoRoot}.env`
  if (existsSync(file)) process.loadEnvFile(file)
}

export function databaseUrl(): string {
  return process.env.DATABASE_URL ?? 'postgres://vizora:vizora@localhost:5432/vizora'
}
