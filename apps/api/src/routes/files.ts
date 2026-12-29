import { schema } from '@vizora/db'
import { and, eq, ne } from 'drizzle-orm'
import { Hono } from 'hono'
import type { Deps } from '../context.ts'
import { canPreview } from '../services/preview.ts'

const HIDDEN_TTL_MS = 5_000

/** Sirve las copias livianas. El original solo sale por la ruta de descarga. */
export function fileRoutes({ db, storage, env }: Deps) {
  const { images } = schema
  let hidden: { ids: Promise<Set<string>>; at: number } | undefined

  /** Las que no están publicadas son pocas: se leen juntas cada tanto en vez de consultar la base por cada archivo. */
  function hiddenIds(): Promise<Set<string>> {
    if (!hidden || Date.now() - hidden.at > HIDDEN_TTL_MS) {
      const ids = db.select({ id: images.id }).from(images).where(ne(images.status, 'published'))
        .then((rows) => new Set(rows.map((r) => r.id)))
      hidden = { ids, at: Date.now() }
      ids.catch(() => { hidden = undefined })
    }
    return hidden.ids
  }

  /** La lista puede tener unos segundos: antes de negar una, se confirma, para que lo recién publicado se vea enseguida. */
  async function isHidden(id: string): Promise<boolean> {
    if (!(await hiddenIds()).has(id)) return false
    const rows = await db.select({ id: images.id }).from(images).where(and(eq(images.id, id), ne(images.status, 'published')))
    return rows.length > 0
  }

  return new Hono().get('/:folder{w320|w640|w1080}/:name{[A-Za-z0-9]+\\.webp}', async (c) => {
    const name = c.req.param('name')
    const id = name.slice(0, -'.webp'.length)
    const signature = c.req.query('ver')
    const preview = signature !== undefined && canPreview(env.BETTER_AUTH_SECRET, id, signature)
    if (!preview && await isHidden(id)) return c.notFound()
    const file = await storage.get(`${c.req.param('folder')}/${name}`)
    if (!file) return c.notFound()
    return c.body(new Uint8Array(file.data), 200, {
      'content-type': file.mime,
      // El navegador la guarda siempre; un caché intermedio, una hora, por si se oculta.
      'cache-control': preview ? 'private, no-store' : 'public, max-age=31536000, s-maxage=3600, immutable',
    })
  })
}
