import type { Page } from '@playwright/test'

/** Con E2E_REAL=1 no se simula nada: todo va contra la API de verdad. */
export const REAL = process.env.E2E_REAL === '1'

/** Responde solo las rutas que todavía no existen en esta rama, con la forma de los contratos comunes. */
export async function simular(page: Page): Promise<void> {
  if (REAL) return
  await page.route('**/api/impressions', (route) => route.fulfill({ status: 204 }))
  await page.route('**/api/events', (route) => route.fulfill({ status: 204 }))
  await page.route('**/api/images/*/report', (route) => route.fulfill({ status: 204 }))
}
