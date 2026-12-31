import { expect, request, test, type Page } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { abrir, conCuenta, sinDesborde } from './apoyo/acciones.ts'
import { REAL } from './apoyo/simulador.ts'

/** El panel no se simula: necesita la API de verdad y el comando que da el rol de dueño. */
test.skip(!REAL, 'Solo con E2E_REAL=1')

async function comoDueno(page: Page, ruta = '/panel'): Promise<void> {
  await abrir(page, '/privacidad')
  const correo = await conCuenta(page)
  execFileSync('pnpm', ['owner:grant', correo])
  await page.goto(ruta)
  await expect(page.getByRole('heading', { level: 1, name: 'Panel' })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Secciones del panel' })).toBeVisible()
}

test('quien no es el dueño no entra', async ({ page }) => {
  await abrir(page, '/panel')
  await expect(page.getByText('Esta sección es solo para el dueño')).toBeVisible()
  await conCuenta(page)
  await page.reload()
  await expect(page.getByText('Esta sección es solo para el dueño')).toBeVisible()
  expect((await page.request.get('/api/admin/summary')).status()).toBe(403)
})

test('las secciones caben en la pantalla', async ({ page }) => {
  await comoDueno(page)
  const secciones = page.getByRole('navigation', { name: 'Secciones del panel' })
  await expect(page.getByRole('meter', { name: /^Gasto: (Este mes|Total de la prueba)$/ })).toBeVisible()
  await sinDesborde(page)
  for (const nombre of ['Estadísticas', 'Por revisar', 'Imágenes', 'Reportes', 'Categorías']) {
    await secciones.getByRole('link', { name: new RegExp(`^${nombre}`) }).click()
    await expect(secciones.getByRole('link', { name: new RegExp(`^${nombre}`) })).toHaveAttribute('aria-current', 'page')
    await sinDesborde(page)
  }
})

// Cambian ajustes que comparten todos: van una vez y en orden.
test.describe('cambios', () => {
  test.describe.configure({ mode: 'serial' })
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'computadora', 'Una sola vez'))

  test('pausar pide confirmación y lo dice arriba', async ({ page }) => {
    await comoDueno(page)
    await page.getByRole('button', { name: 'Pausar el bot' }).click()
    const ventana = page.getByRole('dialog', { name: '¿Pausar el bot?' })
    await ventana.getByRole('button', { name: 'Cancelar' }).click()
    await expect(page.getByText('El bot está en pausa')).toBeHidden()
    await page.getByRole('button', { name: 'Pausar el bot' }).click()
    await ventana.getByRole('button', { name: 'Pausar' }).click()
    await expect(page.getByText('El bot está en pausa')).toBeVisible()
    await page.getByRole('button', { name: 'Reanudar el bot' }).click()
    await expect(page.getByText('El bot está en pausa')).toBeHidden()
  })

  test('subir el límite avisa lo que implica y el día no pasa del mes', async ({ page }) => {
    await comoDueno(page)
    await page.getByRole('button', { name: 'Subir a 20 USD al mes' }).click()
    const ventana = page.getByRole('dialog', { name: '¿Subir el límite?' })
    await expect(ventana).toContainText('El bot podrá gastar hasta 20,00 USD al mes')
    await ventana.getByRole('button', { name: 'Subir el límite' }).click()
    await expect(page.getByLabel('Al mes (USD)')).toHaveValue('20')

    await page.getByLabel('Al día (USD)').fill('30')
    await page.getByRole('button', { name: 'Guardar límites' }).click()
    await expect(page.getByText('El límite del día no puede ser mayor que el del mes.')).toBeVisible()

    await page.getByLabel('Al mes (USD)').fill('0')
    await page.getByLabel('Al día (USD)').fill('0')
    await page.getByRole('button', { name: 'Guardar límites' }).click()
    await expect(page.getByText('El límite del mes es 0')).toBeVisible()

    await page.getByLabel('Al mes (USD)').fill('5')
    await page.getByLabel('Al día (USD)').fill('0,65')
    await page.getByRole('button', { name: 'Guardar límites' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Subir el límite' }).click()
    await expect(page.getByLabel('Al mes (USD)')).toHaveValue('5')
  })

  test('crear, renombrar y apagar una categoría', async ({ page }) => {
    await comoDueno(page, '/panel?ver=categorias')
    const nombre = `Prueba ${Date.now()}`
    await page.getByLabel('Nueva categoría').fill(nombre)
    await page.getByRole('button', { name: 'Crear' }).click()
    await page.getByRole('button', { name: `Renombrar ${nombre}` }).click()
    await page.getByLabel(`Nuevo nombre para ${nombre}`).fill(`${nombre} b`)
    await page.getByRole('button', { name: 'Guardar' }).click()
    await page.getByRole('button', { name: `Apagar ${nombre} b` }).click()
    await expect(page.getByRole('button', { name: `Encender ${nombre} b` })).toBeVisible()
    const { items } = await (await page.request.get('/api/categories')).json() as { items: { name: string }[] }
    expect(items.map((c) => c.name)).not.toContain(`${nombre} b`)
  })

  test('un reporte se revisa: ocultar, y volver a publicar desde la cuadrícula', async ({ page, baseURL }) => {
    const { items: [imagen] } = await (await page.request.post('/api/feed', { data: { limit: 1 } })).json()
    const visitante = await request.newContext({ baseURL })
    const reporte = await visitante.post(`/api/images/${imagen.id}/report`, { data: { reason: 'marca' } })
    expect(reporte.status()).toBe(204)
    await visitante.dispose()

    await comoDueno(page, '/panel?ver=reportes')
    const fila = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: imagen.title }) })
      .filter({ has: page.locator(`img[src*="${imagen.id}"]`) })
    // La imagen puede traer reportes de corridas anteriores.
    await expect(fila).toContainText(/Marca o personaje: \d/)
    await fila.getByRole('button', { name: 'Ocultar' }).click()
    await expect(fila).toHaveCount(0)
    expect((await page.request.get(`/api/images/${imagen.id}`)).status()).toBe(404)

    await page.getByRole('link', { name: 'Imágenes', exact: true }).click()
    await page.getByLabel('Estado').selectOption('hidden')
    await page.locator('li').filter({ has: page.locator(`img[src*="${imagen.id}"]`) })
      .getByRole('button', { name: /^Publicar/ }).click()
    await expect.poll(async () => (await page.request.get(`/api/images/${imagen.id}`)).status()).toBe(200)
  })
})
