import { createAuthClient } from 'better-auth/react'
import { RequestError, send } from '../../lib/http.ts'
import { API_URL } from '../../lib/platform.ts'

const client = createAuthClient({
  baseURL: API_URL || window.location.origin,
  basePath: '/api/auth',
  fetchOptions: { customFetchImpl: send },
})

type Result = { error: ({ status: number } & Record<string, unknown>) | null }

/** Los errores ya llegan en español como `{ error: { code, message } }`. */
async function run(action: Promise<Result>): Promise<void> {
  const { error } = await action
  if (!error) return
  const detail = error.error as { code?: string; message?: string } | undefined
  throw new RequestError(error.status, detail?.code ?? 'error', detail?.message ?? 'Algo falló. Inténtalo otra vez.')
}

export const auth = {
  // El servidor saca el nombre del correo.
  signUp: (email: string, password: string) => run(client.signUp.email({ email, password, name: '' })),
  signIn: (email: string, password: string) => run(client.signIn.email({ email, password })),
  signOut: () => run(client.signOut()),
  requestReset: (email: string) => run(client.requestPasswordReset({ email, redirectTo: '/recuperar' })),
  resetPassword: (token: string, newPassword: string) => run(client.resetPassword({ token, newPassword })),
  deleteAccount: (password: string) => run(client.deleteUser({ password })),
}
