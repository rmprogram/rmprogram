import { z } from 'zod'

const envSchema = z.object({
  PORT: z.coerce.number().int().default(8787),
  /** Dirección pública sin barra final. Vacío en desarrollo. */
  PUBLIC_URL: z.string().default('').transform((v) => v.replace(/\/$/, '')),
  BETTER_AUTH_SECRET: z.string().min(32).default('solo-para-desarrollo-cambiar-en-produccion'),
  NODE_ENV: z.string().default('development'),
})
export type Env = z.infer<typeof envSchema>

export function readEnv(source: Record<string, string | undefined> = process.env): Env {
  const env = envSchema.parse(source)
  if (env.NODE_ENV === 'production') {
    if (!env.PUBLIC_URL) throw new Error('Falta PUBLIC_URL')
    if (env.BETTER_AUTH_SECRET.startsWith('solo-para-desarrollo')) throw new Error('Cambia BETTER_AUTH_SECRET')
  }
  return env
}
