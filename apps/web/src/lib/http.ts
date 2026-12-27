import type { ApiErrorBody, Me } from '@vizora/shared'
import { VIEWER_HEADER } from './limits.ts'
import { API_URL, isApp } from './platform.ts'
import { storage } from './storage.ts'
import { getToken, loadToken, setToken } from './token.ts'

const VIEWER_KEY = 'visitante'
const TIMEOUT_MS = 25_000
const GENERIC = 'Algo falló de nuestro lado. Inténtalo otra vez.'

/** Error de la API con un mensaje listo para mostrar. */
export class RequestError extends Error {
  readonly status: number
  readonly code: string
  constructor(status: number, code: string, message: string) {
    super(message)
    this.name = 'RequestError'
    this.status = status
    this.code = code
  }
}

export const isOffline = (error: unknown) => error instanceof RequestError && error.code === 'sin-conexion'

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
type Options = { json?: unknown; signal?: AbortSignal; keepalive?: boolean }

/** Evita un cargando eterno cuando la red queda colgada. */
function withTimeout(signal?: AbortSignal | null): AbortSignal | undefined {
  if (typeof AbortSignal.any !== 'function') return signal ?? undefined
  return AbortSignal.any([...(signal ? [signal] : []), AbortSignal.timeout(TIMEOUT_MS)])
}

/** `fetch` con visitante y sesión. También lo usa el cliente de cuentas. */
export async function send(url: string | URL | Request, init: RequestInit = {}): Promise<Response> {
  await loadToken()
  const headers = new Headers(init.headers)
  const viewer = storage.get(VIEWER_KEY)
  if (viewer) headers.set(VIEWER_HEADER, viewer)
  const token = getToken()
  if (token) headers.set('authorization', `Bearer ${token}`)

  let response: Response
  try {
    response = await fetch(url, {
      ...init, headers, credentials: isApp ? 'omit' : 'same-origin', signal: withTimeout(init.signal),
    })
  } catch (error) {
    if (init.signal?.aborted) throw error
    throw new RequestError(0, 'sin-conexion', 'No hay conexión. Revisa tu internet e inténtalo otra vez.')
  }
  const nextViewer = response.headers.get(VIEWER_HEADER)
  if (nextViewer) storage.set(VIEWER_KEY, nextViewer)
  const nextToken = response.headers.get('set-auth-token')
  if (nextToken) setToken(nextToken)
  return response
}

async function call<T>(method: Method, path: string, { json, ...init }: Options = {}): Promise<T> {
  const response = await send(`${API_URL}/api${path}`, {
    ...init,
    method,
    ...(json !== undefined && { body: JSON.stringify(json), headers: { 'content-type': 'application/json' } }),
  })
  if (response.ok) return (response.status === 204 ? undefined : await response.json()) as T
  const { error } = await response.json().catch(() => ({})) as Partial<ApiErrorBody>
  throw new RequestError(response.status, error?.code ?? 'error', error?.message ?? GENERIC)
}

let first: Promise<Me> | undefined

/** Pide `/me` una sola vez. Todo lo demás espera, para no crear varios visitantes a la vez. */
export function start(): Promise<Me> {
  return first ??= call<Me>('GET', '/me').catch((error: unknown) => {
    first = undefined
    throw error
  })
}

/** Vuelve a identificar a la persona. Se usa al entrar, al salir y al borrar la cuenta. */
export function restart(): Promise<Me> {
  first = undefined
  return start()
}

export async function request<T>(method: Method, path: string, options?: Options): Promise<T> {
  await start()
  return call<T>(method, path, options)
}

/** Olvida la sesión y el visitante de este dispositivo. */
export function forgetIdentity(): void {
  setToken(null)
  storage.remove(VIEWER_KEY)
}
