import { schema } from '@vizora/db'
import { and, eq } from 'drizzle-orm'
import { extname } from 'node:path'
import { ApiError, createRouter, type Deps } from '../context.ts'

const MAX_NAME = 80

/** Nombre legible a partir del título: sin tildes ni signos y seguro en cualquier sistema. */
export function fileName(title: string, extension: string): string {
  const slug = title.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+/, '').slice(0, MAX_NAME).replace(/-+$/, '')
  return `${slug || 'imagen'}.${extension}`
}

/** Corre antes de identificar al visitante: la web es quien avisa de la descarga. */
export function downloadRoutes({ db, storage }: Deps) {
  const { images, imageFiles, categories } = schema
  return createRouter().get('/images/:id/download', async (c) => {
    const [row] = await db.select({ title: images.title, key: imageFiles.key, mime: imageFiles.mime })
      .from(images)
      .innerJoin(categories, and(eq(categories.id, images.categoryId), eq(categories.active, true)))
      .innerJoin(imageFiles, and(eq(imageFiles.imageId, images.id), eq(imageFiles.variant, 'original')))
      .where(and(eq(images.id, c.req.param('id')), eq(images.status, 'published')))
    const file = row && await storage.get(row.key)
    if (!file) throw new ApiError(404, 'no-existe', 'Esta imagen ya no está disponible.')
    return c.body(new Uint8Array(file.data), 200, {
      'content-type': row.mime,
      'content-length': String(file.data.length),
      'content-disposition': `attachment; filename="${fileName(row.title, extname(row.key).slice(1))}"`,
      // Si la imagen se oculta, deja de poder bajarse.
      'cache-control': 'private, no-cache',
    })
  })
}
