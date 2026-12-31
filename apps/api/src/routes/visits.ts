import { visitInputSchema } from '@vizora/shared'
import { createRouter, valid, type Deps } from '../context.ts'
import { isRobot, recordVisit } from '../services/visits.ts'

export function visitRoutes({ db }: Deps) {
  return createRouter().post('/visits', valid('json', visitInputSchema), async (c) => {
    if (!isRobot(c.req.header('user-agent'))) {
      await recordVisit(db, { viewerId: c.get('viewer').id, source: c.req.valid('json').from })
    }
    return c.body(null, 204)
  })
}
