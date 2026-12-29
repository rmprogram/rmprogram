import { expect, test, type Locator, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { abrir, buscador, CLAVE, conImagenes, correoNuevo, idsVisibles, sinDesborde, tarjetas } from './apoyo/acciones.ts'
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
    const campo = await buscador(page)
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

  test('lo que crea el bot espera el visto bueno, y el panel dice cuándo lo frenó el límite', async ({ page }) => {
    test.setTimeout(90_000)
    const publicas = async () => (await (await page.request.post(`${web.url}/api/feed`, { data: {} })).json()).items as { id: string; title: string }[]
    const cargadas = (imagenes: Locator) => expect.poll(() => imagenes.evaluateAll((todas) =>
      todas.length > 0 && todas.every((img) => (img as HTMLImageElement).naturalWidth > 0))).toBe(true)
    await page.addInitScript(() => localStorage.setItem('app.vizora.mobile.bienvenida', 'lista'))
    await page.goto(`${web.url}/privacidad`)
    const correo = correoNuevo()
    const registro = await page.request.post(`${web.url}/api/auth/sign-up/email`, {
      data: { email: correo, password: CLAVE }, headers: { origin: web.url },
    })
    expect(registro.ok(), await registro.text()).toBe(true)
    web.hacerDueno(correo)

    // Con 0,06 al día caben cuatro imágenes en lote (0,0124 cada una) y la quinta no.
    await page.goto(`${web.url}/panel`)
    await page.getByLabel('Al día (USD)').fill('0,06')
    await page.getByRole('button', { name: 'Guardar límites' }).click()
    await expect.poll(async () => (await (await page.request.get(`${web.url}/api/admin/summary`)).json()).settings.dailyLimitUsd).toBe(0.06)
    await expect(page.getByText(/^El bot llegó al límite/)).toBeHidden()
    web.crear()
    await page.reload()
    await expect(page.getByText(/^El bot llegó al límite de hoy \(0,06 USD\) y sigue mañana/)).toBeVisible()
    await expect(page.getByText('Frenado por el límite').first()).toBeVisible()
    await expect(page.getByText('Pidió 40, creó 4')).toBeVisible()
    expect(await publicas()).toEqual([])

    await page.getByRole('link', { name: 'Por revisar 4 imágenes nuevas' }).click()
    const lista = page.getByRole('main').getByRole('button', { name: /^Ver en grande/ })
    await expect(lista).toHaveCount(4)
    await cargadas(lista.locator('img'))
    await sinDesborde(page)

    await lista.first().click()
    const ventana = page.getByRole('dialog')
    const titulo = ventana.getByRole('heading')
    const elegida = await titulo.innerText()
    await cargadas(ventana.locator('img'))
    await sinDesborde(page)
    await ventana.getByRole('button', { name: 'Publicar' }).click()
    await expect(titulo).not.toHaveText(elegida)
    const descartada = await titulo.innerText()
    await ventana.getByRole('button', { name: 'Descartar' }).click()
    await expect(titulo).not.toHaveText(descartada)
    await ventana.getByRole('button', { name: 'Cerrar' }).click()
    await expect(lista).toHaveCount(2)
    expect((await publicas()).map((i) => i.title)).toEqual([elegida])

    // Desde la lista también, hasta que no queda ninguna.
    await page.getByRole('button', { name: /^Descartar:/ }).first().click()
    await expect(lista).toHaveCount(1)
    await page.getByRole('button', { name: /^Publicar:/ }).first().click()
    await expect(page.getByRole('heading', { name: 'No hay imágenes por revisar' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Por revisar', exact: true })).toBeVisible()
    expect(await publicas()).toHaveLength(2)
  })
})
