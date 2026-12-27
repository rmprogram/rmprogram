import { reportInputSchema } from '@vizora/shared'
import { ApiError, createRouter, valid, type Deps } from '../context.ts'
import { networkHash, reportImage } from '../services/reports.ts'
import { clientIp } from './auth.ts'

export function reportRoutes({ db, env }: Deps) {
  return createRouter()
    .post('/images/:id/report', valid('json', reportInputSchema), async (c) => {
      const result = await reportImage(db, {
        imageId: c.req.param('id'),
        viewerId: c.get('viewer').id,
        reason: c.req.valid('json').reason,
        net: networkHash(env.BETTER_AUTH_SECRET, clientIp(c, env.TRUST_PROXY)),
      })
      if (result === 'no-existe') throw new ApiError(404, 'no-existe', 'Esta imagen ya no está disponible.')
      if (result === 'demasiados') {
        throw new ApiError(429, 'demasiados-reportes', 'Enviaste muchos reportes. Inténtalo en una hora.')
      }
      return c.body(null, 204)
    })
}
