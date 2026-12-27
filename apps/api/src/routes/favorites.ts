import { createRouter, notReady, type Deps } from '../context.ts'

export function favoriteRoutes(_deps: Deps) {
  return createRouter()
    .get('/favorites', () => notReady())
    .put('/favorites/:imageId', () => notReady())
    .delete('/favorites/:imageId', () => notReady())
}
