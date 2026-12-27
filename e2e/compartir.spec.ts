import { expect, test, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { abrir, escuchar, sinDesborde } from './apoyo/acciones.ts'

type Imagen = { id: string; title: string }

async function unaImagen(page: Page): Promise<Imagen> {
  const respuesta = await page.request.post('/api/feed', { data: { limit: 1 } })
  return (await respuesta.json()).items[0]
}

/** El menú del sistema no existe en todos los navegadores de prueba: cada caso lo pone o lo quita. */
async function menuDelSistema(page: Page, como: 'no-hay' | 'comparte' | 'cancela') {
  await page.addInitScript((modo) => {
    const share = modo === 'no-hay' ? undefined : async (datos: ShareData) => {
      (window as { compartido?: ShareData }).compartido = datos
      if (modo === 'cancela') throw new DOMException('cerrado', 'AbortError')
    }
    Object.defineProperty(navigator, 'share', { value: share, configurable: true })
  }, como)
}

const compartidos = (cuerpos: unknown[]) => cuerpos.filter((c) => (c as { kind: string }).kind === 'share')

test('descargar entrega el original con un nombre legible y lo avisa una vez', async ({ page }) => {
  const eventos = escuchar(page, 'POST', /\/api\/events$/)
  await abrir(page)
  const imagen = await unaImagen(page)
  await abrir(page, `/i/${imagen.id}`)
  const [descarga] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Descargar' }).click(),
  ])
  expect(descarga.suggestedFilename()).toMatch(/^[a-z0-9-]+\.(png|jpg|webp)$/)
  const original = await (await page.request.get(`/api/images/${imagen.id}/download`)).body()
  expect((await readFile(await descarga.path())).equals(original)).toBe(true)
  await expect.poll(() => eventos.cuerpos.filter((c) => (c as { kind: string }).kind === 'download')).toHaveLength(1)
})

test('sin menú del sistema ofrece copiar el enlace y las redes', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await menuDelSistema(page, 'no-hay')
  const eventos = escuchar(page, 'POST', /\/api\/events$/)
  await abrir(page)
  const imagen = await unaImagen(page)
  await abrir(page, `/i/${imagen.id}`)

  const boton = page.getByRole('button', { name: 'Compartir' })
  await boton.click()
  const hoja = page.getByRole('dialog', { name: 'Compartir' })
  const enlace = new URL(`/i/${imagen.id}`, page.url()).href
  for (const red of ['WhatsApp', 'Facebook', 'X']) {
    const href = await hoja.getByRole('link', { name: red, exact: true }).getAttribute('href')
    expect(decodeURIComponent(href!)).toContain(enlace)
  }
  await sinDesborde(page)

  await page.keyboard.press('Escape')
  await expect(hoja).toBeHidden()
  await expect(boton).toBeFocused()
  expect(compartidos(eventos.cuerpos)).toHaveLength(0)

  // Así cierra la app lo que está encima cuando se toca Atrás en Android.
  await boton.click()
  await hoja.dispatchEvent('cancel', { cancelable: true })
  await expect(hoja).toBeHidden()

  await boton.click()
  await hoja.getByRole('button', { name: 'Copiar enlace' }).click()
  await expect(page.getByText('Enlace copiado')).toBeVisible()
  await expect(hoja).toBeHidden()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(enlace)
  await expect.poll(() => compartidos(eventos.cuerpos)).toHaveLength(1)
})

test('con menú del sistema comparte el enlace de la imagen', async ({ page }) => {
  await menuDelSistema(page, 'comparte')
  const eventos = escuchar(page, 'POST', /\/api\/events$/)
  await abrir(page)
  const imagen = await unaImagen(page)
  await abrir(page, `/i/${imagen.id}`)
  await page.getByRole('button', { name: 'Compartir' }).click()
  await expect.poll(() => compartidos(eventos.cuerpos)).toHaveLength(1)
  expect(await page.evaluate(() => (window as { compartido?: ShareData }).compartido)).toEqual({
    title: imagen.title, url: new URL(`/i/${imagen.id}`, page.url()).href,
  })
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('cerrar el menú del sistema no muestra error ni cuenta', async ({ page }) => {
  await menuDelSistema(page, 'cancela')
  const eventos = escuchar(page, 'POST', /\/api\/events$/)
  await abrir(page)
  const imagen = await unaImagen(page)
  await abrir(page, `/i/${imagen.id}`)
  await page.getByRole('button', { name: 'Compartir' }).click()
  await expect.poll(() => page.evaluate(() => Boolean((window as { compartido?: ShareData }).compartido))).toBe(true)
  await page.waitForTimeout(500)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('status')).toHaveText('')
  expect(compartidos(eventos.cuerpos)).toHaveLength(0)
})

// Vite no pone las etiquetas: esto va contra la API sirviendo `apps/web/dist`.
test('el enlace compartido trae la vista previa y abre sin cuenta', async ({ page, browserName }) => {
  test.skip(!process.env.E2E_DIST, 'Necesita la web compilada: E2E_DIST=1')
  await abrir(page)
  const imagen = await unaImagen(page)
  const respuesta = await page.goto(`/i/${imagen.id}`)
  expect(respuesta!.status()).toBe(200)
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', imagen.title)
  for (const nombre of ['og:image:width', 'og:image:height']) {
    await expect(page.locator(`meta[property="${nombre}"]`)).toHaveAttribute('content', /^\d+$/)
  }
  const foto = await page.locator('meta[property="og:image"]').getAttribute('content')
  expect(foto).toMatch(/^https?:\/\/.+\/i\/[^/]+\/vista\.jpg$/)
  expect((await page.request.get(foto!)).status()).toBe(200)
  await expect(page.getByRole('heading', { level: 1, name: imagen.title })).toBeVisible()

  const falta = await page.goto('/i/no-existe')
  expect(falta!.status()).toBe(404)
  await expect(page.getByText('Esta imagen ya no está disponible')).toBeVisible()
  expect((await page.request.get('/')).status()).toBe(200)
  expect((await page.request.get('/og.png')).headers()['content-type']).toBe('image/png')
})
