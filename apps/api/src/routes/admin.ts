import { createRouter, notReady, type Deps } from '../context.ts'

export function adminRoutes(_deps: Deps) {
  return createRouter()
    .all('/admin/*', () => notReady())
}
