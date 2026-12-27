import { createRouter, notReady, type Deps } from '../context.ts'

export function creationRoutes(_deps: Deps) {
  return createRouter()
    .post('/creations', () => notReady())
    .get('/creations/:id', () => notReady())
}
