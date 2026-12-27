import type { AiProvider } from '@vizora/ai'
import type { Db } from '@vizora/db'
import type { Storage } from '@vizora/media'
import { VIEWER_HEADER, type SessionUser } from '@vizora/shared'
import { zValidator } from '@hono/zod-validator'
import { Hono, type MiddlewareHandler } from 'hono'
import { HTTPException } from 'hono/http-exception'
import type { ContentfulStatusCode } from 'hono/utils/http-status'
import type { z } from 'zod'
import type { Env } from './env.ts'
import type { Limits } from './services/limiter.ts'
import type { Mailer } from './services/mailer.ts'
import { readSessionUser } from './services/session.ts'
import { resolveViewer } from './services/viewer.ts'

export type Deps = {
  db: Db
  ai: AiProvider
  storage: Storage
  env: Env
  /** Sin él, correo en consola (desarrollo) o error en el registro (producción). */
  mailer?: Mailer
  /** Topes por conexión. Las pruebas comparten uno entre varias sesiones. */
  limits?: Limits
  /** Las pruebas lo reemplazan para simular una sesión. */
  getUser?: (headers: Headers) => Promise<SessionUser | null>
}
export type AppEnv = { Variables: { viewer: { id: string }; user: SessionUser | null } }

/** Error con mensaje en español, listo para mostrar. */
export class ApiError extends HTTPException {
  readonly code: string
  constructor(status: ContentfulStatusCode, code: string, message: string) {
    super(status, { message })
    this.code = code
  }
}

export const createRouter = () => new Hono<AppEnv>()

/** Identifica la sesión y el visitante de cada petición. */
export function identify(deps: Deps): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const user = await (deps.getUser ?? ((h) => readSessionUser(deps, h)))(c.req.raw.headers)
    const viewer = await resolveViewer(deps.db, { headerId: c.req.header(VIEWER_HEADER), userId: user?.id })
    c.set('user', user)
    c.set('viewer', viewer)
    c.header(VIEWER_HEADER, viewer.id)
    await next()
  }
}

export const requireUser: MiddlewareHandler<AppEnv> = async (c, next) => {
  if (!c.get('user')) throw new ApiError(401, 'sin-cuenta', 'Entra en tu cuenta para continuar.')
  await next()
}

export const requireOwner: MiddlewareHandler<AppEnv> = async (c, next) => {
  const user = c.get('user')
  if (!user) throw new ApiError(401, 'sin-cuenta', 'Entra en tu cuenta para continuar.')
  if (user.role !== 'owner') throw new ApiError(403, 'sin-permiso', 'Esta sección es solo para el dueño.')
  await next()
}

export function valid<S extends z.ZodType, T extends 'json' | 'query' | 'param'>(target: T, schema: S) {
  return zValidator(target, schema, (result) => {
    // PostgreSQL no admite el carácter nulo en ningún texto.
    if (!result.success || JSON.stringify(result.data).includes('\\u0000')) throw new ApiError(400, 'datos-invalidos', 'Revisa los datos e inténtalo otra vez.')
  })
}

export function notReady(): never {
  throw new ApiError(501, 'no-disponible', 'Esta función todavía no está lista.')
}
