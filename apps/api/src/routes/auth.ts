import type { ApiErrorBody } from '@vizora/shared'
import type { Context } from 'hono'
import { CLIENT_IP_HEADER, getAuth } from '../auth.ts'
import { createRouter, type AppEnv, type Deps } from '../context.ts'
import type { Env } from '../env.ts'
import { canSendMail } from '../services/mailer.ts'
import { network } from '../services/reports.ts'

/** Errores de Better Auth que puede ver una persona: [código, mensaje]. */
const MESSAGES: Record<string, [string, string]> = {
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: ['correo-repetido', 'Ya hay una cuenta con ese correo. Entra con ella.'],
  FAILED_TO_CREATE_USER: ['correo-repetido', 'No pudimos crear la cuenta. Si ya tienes una con ese correo, entra con ella.'],
  INVALID_EMAIL_OR_PASSWORD: ['credenciales', 'El correo o la contraseña no coinciden.'],
  INVALID_EMAIL: ['correo-invalido', 'Escribe un correo válido.'],
  PASSWORD_TOO_SHORT: ['clave-corta', 'La contraseña necesita al menos 8 caracteres.'],
  PASSWORD_TOO_LONG: ['clave-larga', 'La contraseña es demasiado larga.'],
  INVALID_PASSWORD: ['clave-incorrecta', 'La contraseña no es correcta.'],
  INVALID_TOKEN: ['enlace-vencido', 'El enlace ya no sirve. Pide uno nuevo.'],
  SESSION_EXPIRED: ['confirma-clave', 'Escribe tu contraseña para continuar.'],
  INVALID_ORIGIN: ['origen', 'No se puede hacer desde esta página.'],
  MISSING_OR_NULL_ORIGIN: ['origen', 'No se puede hacer desde esta página.'],
}

const NO_MAIL: ApiErrorBody = {
  error: { code: 'sin-correo', message: 'Por ahora no podemos enviar correos, así que el enlace no te va a llegar. Inténtalo más adelante.' },
}

function translate(status: number, code = ''): ApiErrorBody {
  const [own, message] = MESSAGES[code]
    ?? (status === 429 ? ['demasiados-intentos', 'Demasiados intentos. Espera un minuto.']
      : status === 401 ? ['sin-cuenta', 'Entra en tu cuenta para continuar.']
        : status === 404 ? ['no-existe', 'No encontramos lo que buscas.']
          : status >= 500 ? ['error', 'Algo falló de nuestro lado. Inténtalo otra vez.']
            : ['datos-invalidos', 'Revisa los datos e inténtalo otra vez.'])
  return { error: { code: own!, message: message! } }
}

/** La del socket. Con un proxy de confianza, la de la lista que corresponda según `TRUST_PROXY`. */
export function clientIp(c: Context<AppEnv>, trustProxy: Env['TRUST_PROXY']): string | undefined {
  const forwarded = trustProxy ? c.req.header('x-forwarded-for')?.split(',').at(trustProxy === 'first' ? 0 : -1)?.trim() : undefined
  const { incoming } = (c.env ?? {}) as { incoming?: { socket?: { remoteAddress?: string } } }
  return forwarded || incoming?.socket?.remoteAddress
}

const LOOPBACK = /^(127\.|::1$|::ffff:127\.)/

/**
 * Red de quien llama, para los topes por conexión. Sin valor si viene de esta misma máquina:
 * es desarrollo, o un proxy sin declarar que haría pasar a todo el mundo por una sola persona.
 */
export function connectionOf(c: Context<AppEnv>, trustProxy: Env['TRUST_PROXY']): string | undefined {
  const ip = clientIp(c, trustProxy)
  return ip && !LOOPBACK.test(ip) ? network(ip) : undefined
}

export function authRoutes(deps: Deps) {
  const auth = getAuth(deps)
  return createRouter().all('/auth/*', async (c) => {
    const headers = new Headers(c.req.raw.headers)
    headers.delete(CLIENT_IP_HEADER)
    const ip = clientIp(c, deps.env.TRUST_PROXY)
    if (ip) headers.set(CLIENT_IP_HEADER, ip)

    const { method, url } = c.req.raw
    const body = method === 'GET' || method === 'HEAD' ? undefined : await c.req.arrayBuffer()
    const response = await auth.handler(new Request(url, { method, headers, body }))
    if (response.status < 400) {
      // Mejor decirlo que dejar a alguien esperando un correo. Igual para todos: no revela si la cuenta existe.
      const promised = c.req.path.endsWith('/auth/request-password-reset')
      return promised && !deps.mailer && !canSendMail(deps.env) ? c.json(NO_MAIL, 503) : response
    }

    const detail = await response.json().catch(() => null) as { code?: string; message?: string } | null
    // Un correo mal escrito llega como error de validación genérico, con el campo en el texto.
    const code = detail?.message?.startsWith('[body.email]') ? 'INVALID_EMAIL' : detail?.code
    const retry = response.headers.get('x-retry-after')
    return Response.json(translate(response.status, code), {
      status: response.status,
      headers: retry ? { 'x-retry-after': retry } : {},
    })
  })
}
