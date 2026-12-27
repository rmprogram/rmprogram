import { createRouter, notReady, type Deps } from '../context.ts'

export function downloadRoutes(_deps: Deps) {
  return createRouter()
    .get('/images/:id/download', () => notReady())
}
