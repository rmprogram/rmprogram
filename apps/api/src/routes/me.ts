import type { Me } from '@vizora/shared'
import { createRouter, notReady, type Deps } from '../context.ts'

export function meRoutes(_deps: Deps) {
  return createRouter()
    .get('/me', (c) => c.json({ viewerId: c.get('viewer').id, user: c.get('user'), topics: [] } satisfies Me))
    .put('/me/topics', () => notReady())
}
