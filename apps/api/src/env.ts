import { z } from 'zod'

const envSchema = z.object({
  PORT: z.coerce.number().int().default(8787),
  /** Dirección pública sin barra final. Vacío en desarrollo. */
  PUBLIC_URL: z.string().default('').transform((v) => v.replace(/\/$/, '')),
  BETTER_AUTH_SECRET: z.string().min(32).default('solo-para-desarrollo-cambiar-en-produccion'),
  NODE_ENV: z.string().default('development'),
  /** Puerto de la web en desarrollo: de ahí salen los orígenes y enlaces locales. */
  WEB_PORT: z.coerce.number().int().default(5173),
  /**
   * Solo detrás de un proxy propio: la dirección de quien llama se toma de x-forwarded-for.
   * Vale la última, la que añade el proxy. `first` es para hostings como Railway, que
   * reemplazan la cabecera de quien llama y luego suman sus saltos internos.
   */
  TRUST_PROXY: z.string().default('').transform((v): 'first' | 'last' | false =>
    v === 'first' ? 'first' : v === 'true' || v === '1' ? 'last' : false),
  /** Huellas SHA-256 del certificado de la app, separadas por comas. Con ellas se abren los enlaces en la app. */
  ANDROID_CERT_SHA256: z.string().default('').transform((v) => v.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean)),
})
export type Env = z.infer<typeof envSchema>

export function readEnv(source: Record<string, string | undefined> = process.env): Env {
  const env = envSchema.parse(source)
  // Una dirección pública con https es un servidor real, aunque nadie haya puesto NODE_ENV.
  if (env.PUBLIC_URL.startsWith('https://')) env.NODE_ENV = 'production'
  if (env.NODE_ENV === 'production') {
    if (!env.PUBLIC_URL) throw new Error('Falta PUBLIC_URL')
    if (env.BETTER_AUTH_SECRET.startsWith('solo-para-desarrollo')) throw new Error('Falta BETTER_AUTH_SECRET: pon un texto propio y secreto de 32 letras o más.')
  }
  return env
}
