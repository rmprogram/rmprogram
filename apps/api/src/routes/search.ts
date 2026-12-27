import { createRouter, notReady, type Deps } from '../context.ts'

export function searchRoutes(_deps: Deps) {
  return createRouter()
    .get('/search', () => notReady())
    .get('/search/suggestions', () => notReady())
}
