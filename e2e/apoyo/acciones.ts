import { expect, type Locator, type Page } from '@playwright/test'
import { simular } from './simulador.ts'

export const CLAVE = 'clave-de-prueba-1'
export const correoNuevo = () => `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@prueba.test`

/** Con TRUST_PROXY, cada prueba llega de una dirección distinta y no gasta el límite de las demás. */
const direccion = () => `10.${[0, 0, 0].map(() => Math.floor(Math.random() * 254) + 1).join('.')}`

/** Abre una dirección sin pasar por la bienvenida. */
export async function abrir(page: Page, ruta = '/', { bienvenida = false } = {}): Promise<void> {
  await simular(page)
  await page.setExtraHTTPHeaders({ 'x-forwarded-for': direccion() })
  if (!bienvenida) await page.addInitScript(() => localStorage.setItem('app.vizora.mobile.bienvenida', 'lista'))
  await page.goto(ruta)
}

const letras = () => Math.random().toString(36).replace(/[^a-z]/g, '').slice(0, 7)

/** Una búsqueda que todavía no tiene imágenes. Al azar puede parecerse a las de muestra: se comprueba. */
export async function temaNuevo(page: Page): Promise<string> {
  for (let i = 0; i < 10; i++) {
    const tema = `${letras()} ${letras()}`
    const respuesta = await page.request.get(`/api/search?q=${tema}`)
    if (!(await respuesta.json()).items.length) return tema
  }
  throw new Error('No salió ningún tema sin imágenes.')
}

/** Crea una cuenta directo en la API. La sesión queda en el navegador de la prueba. */
export async function conCuenta(page: Page): Promise<string> {
  const correo = correoNuevo()
  const desde = direccion()
  // La página puede estar en una web aparte, con otra dirección.
  const { origin } = new URL(page.url().startsWith('http') ? page.url()
    : process.env.E2E_URL ?? `http://localhost:${process.env.WEB_PORT ?? 5173}`)
  await expect(async () => {
    const respuesta = await page.request.post('/api/auth/sign-up/email', {
      data: { email: correo, password: CLAVE }, headers: { origin, 'x-forwarded-for': desde },
    })
    // Muchas pruebas seguidas pueden chocar con el límite de registros por minuto.
    expect(respuesta.ok(), await respuesta.text()).toBe(true)
  }).toPass({ intervals: [2000, 10_000, 20_000, 30_000], timeout: 90_000 })
  return correo
}

export const tarjetas = (page: Page): Locator => page.locator('main [data-image]')

export const idsVisibles = (page: Page): Promise<string[]> =>
  tarjetas(page).evaluateAll((lista) => lista.map((li) => (li as HTMLElement).dataset.image!))

export async function conImagenes(page: Page, minimo = 1): Promise<void> {
  await expect.poll(() => tarjetas(page).count()).toBeGreaterThanOrEqual(minimo)
}

/** El buscador. En el celular vive en su propia pantalla. */
export async function buscador(page: Page): Promise<Locator> {
  const campo = page.getByRole('combobox', { name: 'Buscar imágenes' }).filter({ visible: true })
  if (!(await campo.count())) await page.getByRole('link', { name: 'Buscar', exact: true }).filter({ visible: true }).click()
  return campo
}

/** Abre las opciones de una tarjeta: debajo de la imagen en el celular, encima al pasar el ratón en computadora. */
export async function opciones(page: Page, tarjeta: Locator): Promise<Locator> {
  await tarjeta.hover()
  await tarjeta.getByRole('button', { name: /^Opciones de/ }).click()
  const ventana = page.getByRole('dialog')
  await expect(ventana.getByRole('button', { name: 'Reportar imagen' })).toBeVisible()
  return ventana
}

/** Guarda desde la tarjeta, como lo haría la persona en cada tamaño de pantalla. */
export async function guardar(page: Page, tarjeta: Locator, celular: boolean): Promise<void> {
  if (celular) return void await (await opciones(page, tarjeta)).getByRole('button', { name: 'Guardar', exact: true }).click()
  await tarjeta.hover()
  await tarjeta.getByRole('button', { name: /^Guardar/ }).click()
}

export async function verGuardada(page: Page, tarjeta: Locator, celular: boolean, guardada = true): Promise<void> {
  if (!celular) return expect(tarjeta.getByRole('button', { name: /^Guardar/ })).toHaveAttribute('aria-pressed', String(guardada))
  const ventana = await opciones(page, tarjeta)
  await expect(ventana.getByRole('button', { name: guardada ? 'Quitar de Favoritos' : 'Guardar', exact: true })).toBeVisible()
  await ventana.getByRole('button', { name: 'Cerrar' }).click()
  await expect(ventana).toBeHidden()
}

/** Lo que la página mandó a una ruta, simulada o no. */
export function escuchar(page: Page, metodo: string, ruta: RegExp): { cuerpos: unknown[] } {
  const visto = { cuerpos: [] as unknown[] }
  page.on('request', (r) => {
    if (r.method() === metodo && ruta.test(new URL(r.url()).pathname)) visto.cuerpos.push(r.postData() ? r.postDataJSON() : null)
  })
  return visto
}

/** Sin barras de scroll horizontales ni contenido que se salga. */
export async function sinDesborde(page: Page): Promise<void> {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
}
