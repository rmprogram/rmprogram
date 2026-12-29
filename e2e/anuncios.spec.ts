import { expect, test, type Page } from '@playwright/test'
import { abrir, conCuenta, conImagenes, sinDesborde } from './apoyo/acciones.ts'
import { REAL } from './apoyo/simulador.ts'

test.skip(!REAL, 'Solo con E2E_REAL=1')

const GOOGLE = '**/pagead2.googlesyndication.com/**'
const anuncios = (page: Page) => page.locator('main li:has(> ins.adsbygoogle)')

/** Pone en la página lo que el servidor agrega cuando el dueño configura su cuenta, y un Google de mentira. */
async function conAnuncios(page: Page, respuesta: 'filled' | 'unfilled' | 'bloqueado') {
  const pedidos = { programa: 0 }
  await page.route((url) => url.pathname !== '/api' && !/^\/(api|files|assets)\//.test(url.pathname) && !url.pathname.includes('.'), async (route) => {
    if (route.request().resourceType() !== 'document') return route.fallback()
    const original = await route.fetch()
    await route.fulfill({
      response: original,
      body: (await original.text()).replace('</head>',
        '<meta name="google-adsense-account" content="ca-pub-1234567890123456" /><meta name="vizora-anuncios" content="9876543210" /></head>'),
    })
  })
  await page.route(GOOGLE, (route) => {
    pedidos.programa++
    if (respuesta === 'bloqueado') return route.abort()
    return route.fulfill({ contentType: 'text/javascript', body: `
      const llenar = () => {
        const espacio = document.querySelector('ins.adsbygoogle:not([data-ad-status])')
        if (!espacio) throw new Error('No hay espacio libre para el anuncio')
        espacio.innerHTML = '<div style="height:100%;background:#cde">Anuncio de prueba</div>'
        espacio.dataset.adStatus = '${respuesta}'
      }
      for (const _ of window.adsbygoogle ?? []) llenar()
      window.adsbygoogle = { push: llenar }` })
  })
  return pedidos
}

async function bajarHastaUnAnuncio(page: Page) {
  await expect(async () => {
    await page.mouse.wheel(0, 900)
    await expect(anuncios(page).first()).toBeInViewport({ timeout: 200 })
  }).toPass({ timeout: 20_000 })
}

test('sin cuenta de anuncios no se le pide nada a Google', async ({ page }) => {
  let pedidos = 0
  await page.route(GOOGLE, (route) => { pedidos++; return route.abort() })
  await abrir(page)
  await conImagenes(page)
  await page.mouse.wheel(0, 3000)
  await expect(anuncios(page)).toHaveCount(0)
  expect(pedidos).toBe(0)
  expect((await page.request.get('/ads.txt')).status()).toBe(404)
})

test('el anuncio sale entre las imágenes, con su etiqueta y sin tocarlas', async ({ page }) => {
  const errores: string[] = []
  page.on('pageerror', (error) => errores.push(error.message))
  const pedidos = await conAnuncios(page, 'filled')
  await abrir(page)
  await conImagenes(page)
  await bajarHastaUnAnuncio(page)
  const primero = anuncios(page).first()
  await expect(primero.getByText('Anuncios', { exact: true })).toBeVisible()
  await expect(primero.getByText('Anuncio de prueba')).toBeVisible()
  const cercania = await primero.evaluate((li) => {
    const a = li.getBoundingClientRect()
    return Math.min(...[...li.parentElement!.querySelectorAll('[data-image]')].map((otra) => {
      const b = otra.getBoundingClientRect()
      return Math.max(b.left - a.right, a.left - b.right, b.top - a.bottom, a.top - b.bottom)
    }))
  })
  expect(cercania).toBeGreaterThanOrEqual(7.5)
  await sinDesborde(page)

  // Al abrir una imagen y volver, los anuncios siguen en su sitio y el programa se trae una sola vez.
  await page.locator('main [data-image] a').filter({ visible: true }).first().click()
  await expect(page).toHaveURL(/\/i\//)
  await page.goBack()
  await expect(anuncios(page).first()).toBeAttached()
  expect(pedidos.programa).toBe(1)
  expect(errores).toEqual([])
})

for (const caso of ['unfilled', 'bloqueado'] as const) {
  test(`si no llega un anuncio (${caso}), el espacio lleva a las categorías`, async ({ page }) => {
    await conAnuncios(page, caso)
    await abrir(page)
    await conImagenes(page)
    await bajarHastaUnAnuncio(page)
    const primero = anuncios(page).first()
    await expect(primero.getByText('Anuncios', { exact: true })).toBeHidden()
    await primero.getByRole('link', { name: 'Ver categorías' }).click()
    await expect(page).toHaveURL('/buscar')
  })
}

test('Favoritos no lleva anuncios y la privacidad los explica', async ({ page }) => {
  await conAnuncios(page, 'filled')
  await conCuenta(page)
  const { items } = await (await page.request.post('/api/feed', { data: { limit: 30 } })).json() as { items: { id: string }[] }
  for (const { id } of items) await page.request.put(`/api/favorites/${id}`)
  await abrir(page, '/favoritos')
  await conImagenes(page, 15)
  await expect(anuncios(page)).toHaveCount(0)
  await page.goto('/privacidad')
  await expect(page.getByRole('heading', { name: 'Anuncios' })).toBeVisible()
  await expect(page.getByText('No mostramos anuncios')).toBeHidden()
})
