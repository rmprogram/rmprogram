import type { Page, Route } from '@playwright/test'

/** Con E2E_REAL=1 no se simula nada: todo va contra la API de verdad. */
export const REAL = process.env.E2E_REAL === '1'

const json = (route: Route, body: unknown, status = 200) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })

/** Responde solo las rutas que todavía no existen en esta rama, con la forma de los contratos comunes. */
export async function simular(page: Page): Promise<void> {
  if (REAL) return
  await page.route('**/api/impressions', (route) => route.fulfill({ status: 204 }))
  await page.route('**/api/events', (route) => route.fulfill({ status: 204 }))
  await page.route('**/api/images/*/report', (route) => route.fulfill({ status: 204 }))

  let consultas = 0
  await page.route('**/api/creations', (route) => json(route, { id: 'pedido-1', status: 'pending' }))
  await page.route('**/api/creations/*', async (route) => {
    consultas++
    const listo = consultas >= 3
    const items = listo
      ? (await (await page.request.post('/api/feed', { data: { limit: 2 } })).json()).items
      : []
    await json(route, { id: 'pedido-1', status: listo ? 'done' : 'running', items, message: null })
  })
}
