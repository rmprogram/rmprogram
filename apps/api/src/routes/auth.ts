import { createRouter, notReady, type Deps } from '../context.ts'

export function authRoutes(_deps: Deps) {
  return createRouter()
    .all('/auth/*', () => notReady())
}
