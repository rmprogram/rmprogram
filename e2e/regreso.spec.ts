import { expect, test } from '@playwright/test'
import { abrir, conCuenta, conImagenes, idsVisibles } from './apoyo/acciones.ts'
import { REAL } from './apoyo/simulador.ts'

/** Volver, recargar y quedarse sin sesión: lo que pasa cuando nadie sigue el camino previsto. */
test.skip(!REAL, 'Solo con E2E_REAL=1')

test('recargar rápido varias veces no repite imágenes', async ({ page }) => {
  await abrir(page)
  const vistas: string[] = []
  for (let i = 0; i < 6; i++) {
    await conImagenes(page, 6)
    vistas.push(...(await idsVisibles(page)).slice(0, 6))
    await page.reload()
  }
  expect(new Set(vistas).size).toBe(vistas.length)
})

test('si la sesión se cerró en otra pestaña, Favoritos ofrece entrar', async ({ page }) => {
  await conCuenta(page)
  await abrir(page)
  await conImagenes(page)
  await page.context().clearCookies()
  await page.getByRole('link', { name: 'Favoritos' }).filter({ visible: true }).first().click()
  await expect(page.getByRole('main').getByRole('link', { name: 'Entrar' })).toBeVisible()
  await expect(page.getByText('Tu sesión se cerró')).toBeVisible()
})
