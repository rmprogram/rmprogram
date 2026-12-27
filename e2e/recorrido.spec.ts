import { expect, test, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { abrir, CLAVE, conImagenes, correoNuevo, idsVisibles, sinDesborde, tarjetas, temaNuevo } from './apoyo/acciones.ts'
import { webAparte, type Aparte } from './apoyo/aparte.ts'
import { REAL } from './apoyo/simulador.ts'

/** Lo que hace una persona de principio a fin, sin nada simulado. */
test.skip(!REAL, 'Solo con E2E_REAL=1')

const TEMAS = ['Uñas', 'Autos', 'Bodas']

/** Las que alcanza a ver sin bajar. */
const enPantalla = (page: Page) => page.evaluate(() =>
  [...document.querySelectorAll<HTMLElement>('main [data-image]')]
    .filter((el) => { const r = el.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight })
    .map((el) => el.dataset.image!))

async function registrarse(page: Page, ventana: ReturnType<Page['getByRole']>): Promise<string> {
  const correo = correoNuevo()
  await ventana.getByLabel('Correo').fill(correo)
  await ventana.getByLabel('Contraseña', { exact: true }).fill(CLAVE)
  // Hay un límite de registros por minuto y las pruebas comparten dirección.
  await expect(async () => {
    if (await ventana.isVisible()) await ventana.getByRole('button', { name: 'Crear cuenta' }).click()
    await expect(ventana).toBeHidden({ timeout: 3000 })
  }).toPass({ intervals: [1000, 10_000, 20_000, 30_000], timeout: 90_000 })
  return correo
}

test('de la bienvenida a los favoritos', async ({ page, context, browser }) => {
  test.setTimeout(150_000)
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  const errores: string[] = []
  page.on('pageerror', (e) => errores.push(e.message))

  await test.step('entrar y elegir temas', async () => {
    await abrir(page, '/', { bienvenida: true })
    const bienvenida = page.getByRole('dialog', { name: '¿Qué te gusta ver?' })
    for (const tema of TEMAS) await bienvenida.getByRole('checkbox', { name: tema }).check({ force: true })
    await bienvenida.getByRole('button', { name: 'Ver mi inicio' }).click()
    await expect(bienvenida).toBeHidden()
    await conImagenes(page, 10)
    await sinDesborde(page)
  })

  await test.step('recargar trae otras', async () => {
    // Cuenta como vista la que estuvo un segundo en pantalla; se avisan al irse.
    await page.waitForTimeout(1500)
    const antes = await enPantalla(page)
    expect(antes.length).toBeGreaterThan(0)
    await page.reload()
    await expect(page.getByRole('dialog')).toBeHidden()
    await conImagenes(page, 10)
    const despues = await idsVisibles(page)
    expect(despues.filter((id) => antes.includes(id))).toEqual([])
  })

  let id = ''
  let titulo = ''
  await test.step('buscar y abrir', async () => {
    const campo = page.getByRole('combobox', { name: 'Buscar imágenes' }).filter({ visible: true })
    await campo.fill('uñas')
    await campo.press('Enter')
    await expect(page.getByRole('heading', { level: 1 })).toContainText('uñas')
    await conImagenes(page, 4)
    await sinDesborde(page)
    id = (await idsVisibles(page))[0]!
    await tarjetas(page).first().getByRole('link').click()
    await expect(page).toHaveURL(new RegExp(`/i/${id}$`))
    await expect(page.getByRole('link', { name: 'Descargar' })).toBeVisible()
    titulo = await page.getByRole('heading', { level: 1 }).innerText()
    await sinDesborde(page)
  })

  let correo = ''
  await test.step('guardar pide cuenta y termina lo que empezó', async () => {
    await page.getByRole('button', { name: 'Guardar', exact: true }).click()
    correo = await registrarse(page, page.getByRole('dialog', { name: 'Crea tu cuenta para guardarla' }))
    await expect(page.getByText('Guardada en Favoritos')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Guardada', exact: true })).toBeVisible()
    await expect(page).toHaveURL(new RegExp(`/i/${id}$`))
  })

  await test.step('descargar da una imagen de verdad', async () => {
    const [descarga] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('link', { name: 'Descargar' }).click(),
    ])
    const bytes = await readFile(await descarga.path())
    expect(bytes.length).toBeGreaterThan(1000)
    expect(bytes.subarray(0, 4).toString('latin1')).toMatch(/^(\x89PNG|\xff\xd8\xff|RIFF)/)
  })

  await test.step('compartir: el enlace abre sin cuenta en otro navegador', async () => {
    await page.evaluate(() => Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }))
    await page.getByRole('button', { name: 'Compartir' }).click()
    await page.getByRole('dialog', { name: 'Compartir' }).getByRole('button', { name: 'Copiar enlace' }).click()
    await expect(page.getByText('Enlace copiado')).toBeVisible()
    const enlace = await page.evaluate(() => navigator.clipboard.readText())
    const otra = await browser.newContext()
    const visita = await otra.newPage()
    await visita.goto(enlace)
    await expect(visita.getByRole('heading', { level: 1, name: titulo })).toBeVisible()
    await expect.poll(() => visita.locator('main img').first().evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0)
    await otra.close()
  })

  await test.step('la sesión, los temas y lo guardado siguen al volver', async () => {
    await page.goto('/favoritos')
    await expect(page.locator(`main [data-image="${id}"]`)).toBeVisible()
    await page.goto('/cuenta')
    await expect(page.getByText(correo)).toBeVisible()
    for (const tema of TEMAS) await expect(page.getByRole('checkbox', { name: tema })).toBeChecked()
    await sinDesborde(page)
  })

  expect(errores).toEqual([])
})

test.describe('con una web aparte', () => {
  let web: Aparte
  test.beforeAll(async () => { test.setTimeout(120_000); web = await webAparte() })
  test.afterAll(async () => { await web?.apagar() })
  test.describe.configure({ mode: 'serial' })

  test('la galería vacía lo explica y no se rompe', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('app.vizora.mobile.bienvenida', 'lista'))
    await page.goto(web.url)
    await expect(page.getByRole('main').getByRole('heading').first()).toBeVisible()
    await expect(page.getByText(/No pudimos cargar|Algo falló/)).toBeHidden()
    await sinDesborde(page)
  })

  test('el bot se detiene en el límite, la persona lo sabe y el panel lo dice', async ({ page, browser }) => {
    test.setTimeout(120_000)
    const desde = `10.8.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`
    const cuenta = async (p: Page) => {
      const correo = correoNuevo()
      const r = await p.request.post(`${web.url}/api/auth/sign-up/email`, {
        data: { email: correo, password: CLAVE }, headers: { origin: web.url, 'x-forwarded-for': desde },
      })
      expect(r.ok(), await r.text()).toBe(true)
      return correo
    }
    await page.addInitScript(() => localStorage.setItem('app.vizora.mobile.bienvenida', 'lista'))
    await page.goto(`${web.url}/privacidad`)
    web.hacerDueno(await cuenta(page))

    // Con 0,06 al día caben dos imágenes de mentira (0,0247 cada una) y la tercera no.
    await page.goto(`${web.url}/panel`)
    await page.getByLabel('Al día (USD)').fill('0,06')
    await page.getByRole('button', { name: 'Guardar límites' }).click()
    await expect.poll(async () => (await (await page.request.get(`${web.url}/api/admin/summary`)).json()).settings.dailyLimitUsd).toBe(0.06)
    await expect(page.getByText(/^El bot llegó al límite/)).toBeHidden()

    const otra = await browser.newContext({ locale: 'es', viewport: page.viewportSize() })
    const persona = await otra.newPage()
    await persona.addInitScript(() => localStorage.setItem('app.vizora.mobile.bienvenida', 'lista'))
    await persona.goto(`${web.url}/privacidad`)
    await cuenta(persona)
    const pedir = async () => {
      await persona.goto(`${web.url}/buscar?q=${encodeURIComponent(await temaNuevo(page))}`)
      await persona.getByRole('button', { name: 'Crear imágenes de esto' }).click()
    }
    await pedir()
    await expect(persona.getByRole('list', { name: 'Recién creadas' }).getByRole('listitem')).toHaveCount(2, { timeout: 60_000 })
    await pedir()
    await expect(persona.getByText('Por ahora ya no podemos crear más imágenes. Inténtalo más tarde.')).toBeVisible({ timeout: 60_000 })
    await sinDesborde(persona)
    await otra.close()

    const { today } = (await (await page.request.get(`${web.url}/api/admin/summary`)).json()).spend
    expect(today.settledUsd).toBeGreaterThan(0)
    expect(today.settledUsd + today.reservedUsd).toBeLessThanOrEqual(0.06)
    await page.reload()
    await expect(page.getByText(/^El bot llegó al límite de hoy \(0,06 USD\) y sigue mañana/)).toBeVisible()
    await expect(page.getByText('Frenado por el límite').first()).toBeVisible()
    await sinDesborde(page)
  })
})
