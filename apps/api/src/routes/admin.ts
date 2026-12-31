import {
  adminImageInputSchema, adminImagesQuerySchema, categoryInputSchema, categoryPatchSchema, resolveInputSchema,
  settingsInputSchema, statsQuerySchema,
} from '@vizora/shared'
import { ApiError, createRouter, requireOwner, valid, type Deps } from '../context.ts'
import * as admin from '../services/admin.ts'
import { stats } from '../services/stats.ts'

const missing = () => new ApiError(404, 'no-existe', 'No encontramos lo que buscas.')

function checkStatus(result: admin.StatusResult) {
  if (result === 'no-existe') throw missing()
  if (result === 'rechazada') throw new ApiError(409, 'rechazada', 'Esta imagen no pasó el filtro y no se puede publicar.')
}

function category(result: admin.CategoryResult) {
  if (result === 'no-existe') throw missing()
  if (result === 'sin-letras') throw new ApiError(400, 'datos-invalidos', 'Escribe un nombre con letras o números.')
  if (result === 'repetida') throw new ApiError(409, 'repetida', 'Ya hay una categoría con ese nombre.')
  return result
}

export function adminRoutes({ db, ai, storage, env }: Deps) {
  const panel = { db, storage, secret: env.BETTER_AUTH_SECRET }
  return createRouter()
    .use('/admin/*', requireOwner)
    .get('/admin/summary', async (c) => c.json(await admin.summary(db, ai)))
    .get('/admin/stats', valid('query', statsQuerySchema), async (c) =>
      c.json(await stats(panel, { zone: c.req.valid('query').zona })))
    .put('/admin/settings', valid('json', settingsInputSchema), async (c) => {
      const saved = await admin.saveSettings(db, c.req.valid('json'))
      if (!saved) throw new ApiError(400, 'limites', 'El límite del día no puede ser mayor que el del mes.')
      return c.json(saved)
    })
    .get('/admin/images', valid('query', adminImagesQuerySchema), async (c) =>
      c.json(await admin.listImages(panel, c.req.valid('query'))))
    .patch('/admin/images/:id', valid('json', adminImageInputSchema), async (c) => {
      const { status } = c.req.valid('json')
      checkStatus(await admin.setImageStatus(db, c.req.param('id'), status))
      return c.json({ status })
    })
    .get('/admin/reports', async (c) => c.json({ items: await admin.listReports(panel) }))
    .post('/admin/reports/:imageId/resolve', valid('json', resolveInputSchema), async (c) => {
      const status = c.req.valid('json').action === 'keep' ? 'published' as const : 'hidden' as const
      checkStatus(await admin.setImageStatus(db, c.req.param('imageId'), status))
      return c.json({ status })
    })
    .post('/admin/categories', valid('json', categoryInputSchema), async (c) =>
      c.json(category(await admin.createCategory(db, c.req.valid('json').name)), 201))
    .patch('/admin/categories/:id', valid('json', categoryPatchSchema), async (c) =>
      c.json(category(await admin.updateCategory(db, c.req.param('id'), c.req.valid('json')))))
}
