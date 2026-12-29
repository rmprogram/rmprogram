import { schema } from '@vizora/db'
import { brand } from '@vizora/shared'
import { eq } from 'drizzle-orm'
import { Hono } from 'hono'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, expect, test } from 'vitest'
import { readEnv } from '../env.ts'
import { createTestApp, insertImages } from '../testing.ts'
import { pageRoutes } from './pages.ts'

let t: Awaited<ReturnType<typeof createTestApp>>
let dist: string
let shown: string
let tricky: string
let hidden: string
let off: string

beforeAll(async () => {
  t = await createTestApp()
  // La misma plantilla que compila la web.
  const template = await readFile(new URL('../../../web/index.html', import.meta.url), 'utf8')
  dist = await mkdtemp(join(tmpdir(), 'vizora-dist-'))
  await writeFile(join(dist, 'index.html'), template
    .replaceAll('%MARCA_NOMBRE%', brand.name).replaceAll('%MARCA_LEMA%', brand.tagline)
    .replaceAll('%MARCA_DESCRIPCION%', brand.description).replaceAll('%MARCA_LOGO%', brand.logo))
  await writeFile(join(dist, 'logo.svg'), '<svg/>')
  ;[shown, tricky, hidden, off] = await insertImages(t.db, [
    { title: 'Dormitorio cálido', description: 'Luz de tarde y madera.', categoryId: 'autos' },
    { title: '"><script>alert(1)</script> $& $1', description: "' onload='x", categoryId: 'autos' },
    { title: 'Oculta secreta', categoryId: 'autos', status: 'hidden' },
    { title: 'Apagada', categoryId: 'unas' },
  ]) as [string, string, string, string]
  await t.db.update(schema.categories).set({ active: false }).where(eq(schema.categories.id, 'unas'))
  await t.db.update(schema.imageFiles).set({ width: 1080, height: 1620 }).where(eq(schema.imageFiles.variant, 'w1080'))
})
afterAll(async () => {
  await t.close()
  await rm(dist, { recursive: true, force: true })
})

const site = (env: Record<string, string> = {}) => new Hono().route('/', pageRoutes({ ...t, env: readEnv({ BETTER_AUTH_SECRET: 'x'.repeat(40), ...env }) }, dist))
const meta = (html: string, key: string) =>
  [...html.matchAll(new RegExp(`<meta (?:property|name)="${key}" content="([^"]*)"`, 'g'))].map((m) => m[1])

test('la página de una imagen trae sus etiquetas, con direcciones absolutas y medidas reales', async () => {
  const r = await site({ PUBLIC_URL: 'https://ejemplo.test/' }).request(`/i/${shown}`)
  expect(r.status).toBe(200)
  const html = await r.text()
  expect(meta(html, 'og:title')).toEqual(['Dormitorio cálido'])
  expect(meta(html, 'og:description')).toEqual(['Luz de tarde y madera.'])
  expect(meta(html, 'description')).toEqual(['Luz de tarde y madera.'])
  expect(meta(html, 'og:url')).toEqual([`https://ejemplo.test/i/${shown}`])
  expect(meta(html, 'og:image')).toEqual([`https://ejemplo.test/i/${shown}/vista.jpg`])
  expect(meta(html, 'og:image:width')).toEqual(['800'])
  expect(meta(html, 'og:image:height')).toEqual(['1200'])
  expect(meta(html, 'twitter:card')).toEqual(['summary_large_image'])
  expect(html.match(/<title>/g)).toHaveLength(1)
  expect(html).toContain(`<title>Dormitorio cálido | ${brand.name}</title>`)
  expect(html).not.toContain('<!--META-->')
})

test('sin PUBLIC_URL usa el origen de la petición', async () => {
  const html = await (await site().request(`http://local.test:8000/i/${shown}`)).text()
  expect(meta(html, 'og:image')).toEqual([`http://local.test:8000/i/${shown}/vista.jpg`])
})

test('un título con código sale escapado', async () => {
  const html = await (await site().request(`/i/${tricky}`)).text()
  expect(html).not.toContain('<script>alert')
  expect(meta(html, 'og:title')).toEqual(['&quot;&gt;&lt;script&gt;alert(1)&lt;/script&gt; $&amp; $1'])
  expect(meta(html, 'og:description')).toEqual(['&#39; onload=&#39;x'])
})

test('con la categoría apagada, un enlace ya compartido sigue abriendo', async () => {
  const r = await site().request(`/i/${off}`)
  expect(r.status).toBe(200)
  expect(meta(await r.text(), 'og:title')).toEqual(['Apagada'])
})

test('un archivo de una versión anterior da 404, no la página de inicio', async () => {
  expect((await site().request('/assets/panel-viejo.js')).status).toBe(404)
})

test('oculta o inexistente: 404 con la web cargada y sin datos de la imagen', async () => {
  for (const id of [hidden, 'no-existe']) {
    const r = await site().request(`/i/${id}`)
    expect(r.status).toBe(404)
    const html = await r.text()
    expect(html).toContain('<div id="root">')
    expect(html).not.toContain('Oculta secreta')
    expect(meta(html, 'og:title')).toEqual([`${brand.name}: ${brand.tagline}`])
  }
})

test('las demás páginas llevan las etiquetas de la marca', async () => {
  for (const path of ['/', '/buscar', '/cualquier/cosa']) {
    const r = await site({ PUBLIC_URL: 'https://ejemplo.test' }).request(path)
    expect(r.status).toBe(200)
    const html = await r.text()
    expect(meta(html, 'og:title')).toEqual([`${brand.name}: ${brand.tagline}`])
    expect(meta(html, 'og:image')).toEqual(['https://ejemplo.test/og.png'])
    expect(meta(html, 'description')).toEqual([brand.description])
    expect(html.match(/<title>/g)).toHaveLength(1)
  }
  expect(await (await site().request('/logo.svg')).text()).toBe('<svg/>')
})

test('sitemap.xml lista solo las publicadas de categorías activas', async () => {
  const r = await site({ PUBLIC_URL: 'https://ejemplo.test' }).request('/sitemap.xml')
  expect(r.headers.get('content-type')).toContain('xml')
  const urls = [...(await r.text()).matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1])
  expect(urls.filter((u) => u!.includes('/i/')).sort()).toEqual([shown, tricky].map((id) => `https://ejemplo.test/i/${id}`).sort())
  expect(urls).toContain('https://ejemplo.test/')
})

test('robots.txt apunta al sitemap y deja ver las fotos', async () => {
  const text = await (await site({ PUBLIC_URL: 'https://ejemplo.test' }).request('/robots.txt')).text()
  expect(text).toContain('Sitemap: https://ejemplo.test/sitemap.xml')
  expect(text).toContain('Disallow: /api/')
  expect(text).not.toContain('Disallow: /files')
  // Para aprobar los anuncios, Google abre las páginas: tiene que poder cargar las imágenes que muestran.
  for (const path of ['feed', 'images/', 'categories', 'me']) expect(text).toContain(`Allow: /api/${path}\n`)
})

test('sin código de anuncios no hay ads.txt ni rastro de Google en las páginas', async () => {
  expect((await site().request('/ads.txt')).status).toBe(404)
  expect(await (await site().request('/')).text()).not.toMatch(/adsense|anuncios/)
})

test('con el código, Google puede comprobar el sitio; los anuncios esperan al bloque', async () => {
  const ADSENSE_CLIENT = 'ca-pub-1234567890123456'
  const checked = site({ ADSENSE_CLIENT })
  const ads = await checked.request('/ads.txt')
  expect(ads.headers.get('content-type')).toContain('text/plain')
  expect(await ads.text()).toBe('google.com, pub-1234567890123456, DIRECT, f08c47fec0942fa0\n')
  for (const path of ['/', `/i/${shown}`]) {
    const html = await (await checked.request(path)).text()
    expect(meta(html, 'google-adsense-account')).toEqual([ADSENSE_CLIENT])
    expect(meta(html, 'vizora-anuncios')).toEqual([])
    expect(meta(await (await site({ ADSENSE_CLIENT, ADSENSE_SLOT: '9876543210' }).request(path)).text(), 'vizora-anuncios')).toEqual(['9876543210'])
  }
})

test('un código de anuncios mal copiado no arranca', () => {
  expect(readEnv({ ADSENSE_CLIENT: ' pub-1234567890123456 ' }).ADSENSE_CLIENT).toBe('ca-pub-1234567890123456')
  expect(() => readEnv({ ADSENSE_CLIENT: 'ca-pub-123' })).toThrow('ADSENSE_CLIENT')
  expect(() => readEnv({ ADSENSE_CLIENT: 'ca-pub-1234567890123456', ADSENSE_SLOT: 'x' })).toThrow('ADSENSE_SLOT')
  expect(() => readEnv({ ADSENSE_SLOT: '9876543210' })).toThrow('ADSENSE_CLIENT')
})

test('assetlinks sale de la configuración y da 404 sin huella', async () => {
  expect((await site().request('/.well-known/assetlinks.json')).status).toBe(404)
  const print = Array.from({ length: 32 }, () => 'ab').join(':')
  const r = await site({ ANDROID_CERT_SHA256: ` ${print} ` }).request('/.well-known/assetlinks.json')
  expect(r.status).toBe(200)
  expect(await r.json()).toEqual([{
    relation: ['delegate_permission/common.handle_all_urls'],
    target: { namespace: 'android_app', package_name: brand.appId, sha256_cert_fingerprints: [print.toUpperCase()] },
  }])
})

test('la vista previa es un JPEG con las medidas anunciadas, solo de imágenes publicadas', async () => {
  const { image } = await t.ai.generate({ prompt: 'faro', shape: 'portrait' })
  for (const id of [shown, hidden, off]) await t.storage.put(`w1080/${id}.webp`, image, 'image/webp')
  const r = await site().request(`/i/${shown}/vista.jpg`)
  expect(r.headers.get('content-type')).toBe('image/jpeg')
  const jpeg = Buffer.from(await r.arrayBuffer())
  expect([...jpeg.subarray(0, 3)]).toEqual([0xff, 0xd8, 0xff])
  // Alto y ancho del marco SOF del JPEG.
  const frame = jpeg.findIndex((byte, i) => byte === 0xff && [0xc0, 0xc2].includes(jpeg[i + 1]!))
  expect([jpeg.readUInt16BE(frame + 7), jpeg.readUInt16BE(frame + 5)]).toEqual([800, 1200])
  for (const id of [hidden, 'no-existe']) {
    expect((await site().request(`/i/${id}/vista.jpg`)).status).toBe(404)
  }
})
