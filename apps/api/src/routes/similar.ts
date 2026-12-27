import { createRouter, notReady, type Deps } from '../context.ts'

export function similarRoutes(_deps: Deps) {
  return createRouter()
    .get('/images/:id/similar', () => notReady())
}
