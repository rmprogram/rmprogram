import { createRouter, notReady, type Deps } from '../context.ts'

export function reportRoutes(_deps: Deps) {
  return createRouter()
    .post('/images/:id/report', () => notReady())
}
