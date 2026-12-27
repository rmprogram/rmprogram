import { isApp } from './platform.ts'

const KEY = 'sesion'
let token: string | null = null
let ready: Promise<void> | undefined

/** La app no usa cookies: guarda el token en las preferencias del teléfono. */
export function loadToken(): Promise<void> {
  if (!isApp) return Promise.resolve()
  return ready ??= import('@capacitor/preferences')
    .then(({ Preferences }) => Preferences.get({ key: KEY }))
    .then(({ value }) => { token ??= value })
    .catch(() => {})
}

export const getToken = () => token

export function setToken(next: string | null): void {
  if (!isApp) return
  token = next
  void import('@capacitor/preferences')
    .then(({ Preferences }) => (next ? Preferences.set({ key: KEY, value: next }) : Preferences.remove({ key: KEY })))
    .catch(() => {})
}
