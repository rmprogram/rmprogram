// Crea el ícono y la pantalla de inicio de Android, y la imagen de vista previa de la web,
// a partir del logo y la marca. Uso: pnpm app:marca [--fondo "#FFFFFF"]
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { parseArgs } from 'node:util'
import { brand } from '../../../packages/shared/src/brand.ts'

// sharp es dependencia de @vizora/media; la web no la necesita para nada más.
const sharp = createRequire(new URL('../../../packages/media/package.json', import.meta.url))('sharp')

const web = new URL('../', import.meta.url)
const res = new URL('android/app/src/main/res/', web)
/** Color detrás del logo en el ícono del teléfono: el mismo del círculo, para que solo se vea la V. */
const { values: { fondo } } = parseArgs({ options: { fondo: { type: 'string', default: brand.colors.accent } } })
const logo = await readFile(new URL(`public${brand.logo}`, web))

/** Dibuja el logo nítido al tamaño pedido. */
const mark = (size) => sharp(logo, { density: 1200 }).resize(size, size, { fit: 'contain', background: '#0000' }).png().toBuffer()

/** Lienzo de un color (o transparente) con el logo al centro. */
async function canvas(width, height, size, background = '#0000', circle = false) {
  const layers = [{ input: await mark(Math.round(size)) }]
  if (circle) {
    layers.unshift({ input: Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><circle cx="${width / 2}" cy="${height / 2}" r="${width / 2}" fill="${background}"/></svg>`,
    ) })
  }
  return sharp({ create: { width, height, channels: 4, background: circle ? '#0000' : background } }).composite(layers).png().toBuffer()
}

const save = async (url, image) => writeFile(url, await image)

for (const [density, scale] of [['mdpi', 1], ['hdpi', 1.5], ['xhdpi', 2], ['xxhdpi', 3], ['xxxhdpi', 4]]) {
  const folder = new URL(`mipmap-${density}/`, res)
  const legacy = 48 * scale
  const adaptive = 108 * scale
  await save(new URL('ic_launcher.png', folder), mark(legacy))
  await save(new URL('ic_launcher_round.png', folder), canvas(legacy, legacy, legacy, fondo, true))
  // Android recorta el borde: el logo ocupa los 72 puntos visibles de 108.
  await save(new URL('ic_launcher_foreground.png', folder), canvas(adaptive, adaptive, adaptive * 2 / 3))
}

await writeFile(new URL('values/ic_launcher_background.xml', res), `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">${fondo}</color>
</resources>
`)

for (const folder of await readdir(res)) {
  if (!folder.startsWith('drawable')) continue
  const splash = new URL(`${folder}/splash.png`, res)
  const current = await readFile(splash).catch(() => null)
  if (!current) continue
  const { width, height } = await sharp(current).metadata()
  await save(splash, canvas(width, height, Math.min(width, height) * 0.3, brand.colors.paper))
}

// Vista previa de las páginas que no son de una imagen.
await save(new URL('public/og.png', web), canvas(1200, 630, 400, brand.colors.paper))

// Nombre e identificador de la app, para que también salgan de la marca.
const xml = (text) => text.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]).replace(/['"]/g, '\\$&')
await writeFile(new URL('values/strings.xml', res), `<?xml version='1.0' encoding='utf-8'?>
<resources>
    <string name="app_name">${xml(brand.name)}</string>
    <string name="title_activity_main">${xml(brand.name)}</string>
    <string name="package_name">${brand.appId}</string>
    <string name="custom_url_scheme">${brand.appId}</string>
</resources>
`)
const gradle = new URL('android/app/build.gradle', web)
await writeFile(gradle, (await readFile(gradle, 'utf8')).replace(/applicationId "[^"]*"/, `applicationId "${brand.appId}"`))

console.log('Ícono, pantalla de inicio e imagen de vista previa creados.')
