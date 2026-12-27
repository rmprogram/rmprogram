import { Hono } from 'hono'
import type { Deps } from '../context.ts'

/** Sirve las copias livianas. El original solo sale por la ruta de descarga. */
export function fileRoutes({ storage }: Deps) {
  return new Hono().get('/:folder{w320|w640|w1080}/:name{[A-Za-z0-9]+\\.webp}', async (c) => {
    const file = await storage.get(`${c.req.param('folder')}/${c.req.param('name')}`)
    if (!file) return c.notFound()
    return c.body(new Uint8Array(file.data), 200, {
      'content-type': file.mime,
      'cache-control': 'public, max-age=31536000, immutable',
    })
  })
}
