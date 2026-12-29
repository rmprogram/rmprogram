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
  /** Clave de Brevo (brevo.com) para enviar correos y el remitente verificado allí. Van las dos o ninguna. */
  BREVO_API_KEY: z.string().trim().default(''),
  MAIL_FROM: z.string().trim().default(''),
  /** Cuenta de AdSense (ca-pub-…). Con ella Google comprueba el sitio. No es secreta: va en cada página. */
  ADSENSE_CLIENT: z.string().default('').transform((v) => v.trim().replace(/^pub-/, 'ca-pub-'))
    .refine((v) => !v || /^ca-pub-\d{16}$/.test(v), 'ADSENSE_CLIENT debe ser ca-pub- y 16 números.'),
  /** Bloque de anuncios de esa cuenta. Sin él no se muestra ninguno. */
  ADSENSE_SLOT: z.string().trim().default('').refine((v) => /^\d*$/.test(v), 'ADSENSE_SLOT son solo números.'),
  /** Huellas SHA-256 del certificado de la app, separadas por comas. Con ellas se abren los enlaces en la app. */
  ANDROID_CERT_SHA256: z.string().default('').transform((v) => v.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean)),
})
export type Env = z.infer<typeof envSchema>

export function readEnv(source: Record<string, string | undefined> = process.env): Env {
  const env = envSchema.parse(source)
  // Una dirección pública con https es un servidor real, aunque nadie haya puesto NODE_ENV.
  if (env.PUBLIC_URL.startsWith('https://')) env.NODE_ENV = 'production'
  if (!env.BREVO_API_KEY !== !env.MAIL_FROM) throw new Error('Para enviar correos hacen falta BREVO_API_KEY y MAIL_FROM.')
  if (env.ADSENSE_SLOT && !env.ADSENSE_CLIENT) throw new Error('Para mostrar anuncios falta ADSENSE_CLIENT.')
  if (env.NODE_ENV === 'production') {
    if (!env.PUBLIC_URL) throw new Error('Falta PUBLIC_URL')
    if (env.BETTER_AUTH_SECRET.startsWith('solo-para-desarrollo')) throw new Error('Falta BETTER_AUTH_SECRET: pon un texto propio y secreto de 32 letras o más.')
  }
  return env
}
