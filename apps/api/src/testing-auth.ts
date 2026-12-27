import { VIEWER_HEADER, type ApiErrorBody } from '@vizora/shared'
import { createApp } from './app.ts'
import { readEnv } from './env.ts'
import type { Mail } from './services/mailer.ts'
import { createTestApp } from './testing.ts'

export const WEB = 'http://localhost:5173'
export const PASSWORD = 'clave-segura-1'

let addresses = 0

/** API con sesiones reales (sin `getUser`): cookies, portador y correo capturado. */
export async function createHttpApp(vars: Record<string, string> = {}) {
  const t = await createTestApp()
  const mails: Mail[] = []
  const app = createApp({
    ...t, env: readEnv({ TRUST_PROXY: 'true', ...vars }),
    mailer: { async send(mail) { mails.push(mail) } },
  })

  /** Un navegador: conserva cookies, visitante y dirección propia. */
  function browser(options: { ip?: string; origin?: string; bearer?: boolean } = {}) {
    const n = ++addresses
    const ip = options.ip ?? `10.0.${n >> 8}.${n & 255}`
    const jar = new Map<string, string>()
    const state = { viewerId: undefined as string | undefined, token: undefined as string | undefined }
    async function send(method: string, path: string, json?: unknown, extra: Record<string, string> = {}) {
      const response = await app.request(`/api${path}`, {
        method,
        headers: {
          origin: options.origin ?? WEB,
          'x-forwarded-for': ip,
          ...(state.viewerId && { [VIEWER_HEADER]: state.viewerId }),
          ...(json !== undefined && { 'content-type': 'application/json' }),
          ...(!options.bearer && jar.size && { cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') }),
          ...(options.bearer && state.token && { authorization: `Bearer ${state.token}` }),
          ...extra,
        },
        ...(json !== undefined && { body: JSON.stringify(json) }),
      })
      state.viewerId = response.headers.get(VIEWER_HEADER) ?? state.viewerId
      state.token = response.headers.get('set-auth-token') ?? state.token
      for (const cookie of response.headers.getSetCookie()) {
        const [pair] = cookie.split(';')
        const at = pair!.indexOf('=')
        const [name, value] = [pair!.slice(0, at), pair!.slice(at + 1)]
        if (value) jar.set(name, value)
        else jar.delete(name)
      }
      return response
    }
    const browserClient = {
      state, jar, send,
      get: (path: string) => send('GET', path),
      post: (path: string, json: unknown = {}) => send('POST', path, json),
      put: (path: string, json: unknown = {}) => send('PUT', path, json),
      delete: (path: string) => send('DELETE', path),
      signUp: (email: string, extra: Record<string, unknown> = {}) =>
        send('POST', '/auth/sign-up/email', { email, password: PASSWORD, ...extra }),
      signIn: (email: string, password = PASSWORD) => send('POST', '/auth/sign-in/email', { email, password }),
    }
    return browserClient
  }

  return { ...t, app, mails, browser }
}

export const errorOf = async (response: Response) => (await response.json() as ApiErrorBody).error
