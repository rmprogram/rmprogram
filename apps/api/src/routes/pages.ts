import { serveStatic } from '@hono/node-server/serve-static'
import { repoRoot, schema } from '@vizora/db'
import { previewJpeg, previewSize } from '@vizora/media'
import { brand } from '@vizora/shared'
import { and, desc, eq } from 'drizzle-orm'
import { Hono, type Context } from 'hono'
import { existsSync, readFileSync } from 'node:fs'
import { relative } from 'node:path'
import type { Deps } from '../context.ts'
import { escapeHtml, withMeta, type PageMeta } from '../services/html.ts'

/** Máximo que admite un solo sitemap, con margen para las páginas fijas. */
const SITEMAP_LIMIT = 49_000
/** Lo que un buscador necesita para ver las imágenes de una página. Las búsquedas no: cuestan dinero. */
const CRAWLABLE = ['/api/feed', '/api/images/', '/api/categories', '/api/me']
/** La crea `pnpm app:marca` a partir del logo. */
const BRAND_IMAGE = { path: '/og.png', width: 1200, height: 630, type: 'image/png', alt: brand.name }

/** Sirve la web ya compilada. En desarrollo la sirve Vite. */
export function pageRoutes({ db, storage, env }: Deps, dist = `${repoRoot}apps/web/dist`) {
  const { images, imageFiles, categories } = schema
  const app = new Hono()
  const origin = (c: Context) => env.PUBLIC_URL || new URL(c.req.url).origin

  app.get('/robots.txt', (c) => c.text(
    `User-agent: *\n${CRAWLABLE.map((path) => `Allow: ${path}\n`).join('')}Disallow: /api/\nDisallow: /panel\n\nSitemap: ${origin(c)}/sitemap.xml\n`,
  ))

  // Dice a los anunciantes quién puede vender anuncios aquí. El último dato es el de Google, igual para todos.
  app.get('/ads.txt', (c) => (env.ADSENSE_CLIENT
    ? c.text(`google.com, ${env.ADSENSE_CLIENT.replace('ca-', '')}, DIRECT, f08c47fec0942fa0\n`)
    : c.notFound()))

  app.get('/sitemap.xml', async (c) => {
    const rows = await db.select({ id: images.id, createdAt: images.createdAt }).from(images)
      .innerJoin(categories, eq(categories.id, images.categoryId))
      .where(and(eq(images.status, 'published'), eq(categories.active, true))).orderBy(desc(images.createdAt)).limit(SITEMAP_LIMIT)
    const url = (path: string, date?: Date) =>
      `<url><loc>${escapeHtml(origin(c) + path)}</loc>${date ? `<lastmod>${date.toISOString().slice(0, 10)}</lastmod>` : ''}</url>`
    return c.body([
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      url('/'), url('/privacidad'), url('/terminos'),
      ...rows.map((row) => url(`/i/${row.id}`, row.createdAt)),
      '</urlset>',
    ].join('\n'), 200, { 'content-type': 'application/xml; charset=utf-8' })
  })

  // Con esto Android comprueba que la app puede abrir los enlaces de este dominio.
  app.get('/.well-known/assetlinks.json', (c) => {
    const prints = env.ANDROID_CERT_SHA256
    if (!prints.length) return c.notFound()
    return c.json([{
      relation: ['delegate_permission/common.handle_all_urls'],
      target: { namespace: 'android_app', package_name: brand.appId, sha256_cert_fingerprints: prints },
    }])
  })

  const publishedImage = async (id: string) => (await db.select({
    title: images.title, description: images.description, alt: images.alt,
    key: imageFiles.key, width: imageFiles.width, height: imageFiles.height,
  }).from(images)
    .innerJoin(imageFiles, and(eq(imageFiles.imageId, images.id), eq(imageFiles.variant, 'w1080')))
    .where(and(eq(images.id, id), eq(images.status, 'published'))))[0]

  app.get('/i/:id/vista.jpg', async (c) => {
    const row = await publishedImage(c.req.param('id'))
    const file = row && await storage.get(row.key)
    if (!file) return c.notFound()
    return c.body(new Uint8Array(await previewJpeg(file.data, previewSize(row))), 200, {
      'content-type': 'image/jpeg', 'cache-control': 'public, max-age=86400',
    })
  })

  if (!existsSync(`${dist}/index.html`)) return app
  const index = readFileSync(`${dist}/index.html`, 'utf8')

  const brandMeta = (c: Context) => ({
    title: `${brand.name}: ${brand.tagline}`,
    description: brand.description,
    url: origin(c) + c.req.path,
    image: { ...BRAND_IMAGE, url: origin(c) + BRAND_IMAGE.path },
  })
  const ads = { client: env.ADSENSE_CLIENT, slot: env.ADSENSE_SLOT }
  const html = (c: Context, meta: Omit<PageMeta, 'ads'>, status: 200 | 404 = 200) =>
    c.html(withMeta(index, { ...meta, ads }), status, { 'cache-control': 'no-cache' })

  return app
    // Una carpeta no tiene índice aquí: con `index: ''` intentaría leerla y `/` fallaría.
    .use('*', serveStatic({ root: relative(process.cwd(), dist) || '.', index: 'sin-indice' }))
    // Un archivo de una versión anterior: con la página en su lugar, la pestaña abierta fallaría.
    .get('/assets/*', (c) => c.notFound())
    .get('/i/:id', async (c) => {
      const row = await publishedImage(c.req.param('id'))
      // La web se carga igual y muestra su propio mensaje.
      if (!row) return html(c, brandMeta(c), 404)
      return html(c, {
        title: `${row.title} | ${brand.name}`,
        description: row.description || brand.description,
        url: origin(c) + c.req.path,
        image: {
          url: `${origin(c)}/i/${c.req.param('id')}/vista.jpg`,
          ...previewSize(row), type: 'image/jpeg', alt: row.alt,
        },
      })
    })
    .get('*', (c) => html(c, brandMeta(c)))
}
