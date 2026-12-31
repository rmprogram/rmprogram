import { devices, expect, test } from '@playwright/test'
import { abrir, conCuenta, sinDesborde } from './apoyo/acciones.ts'
import { webAparte, type Aparte } from './apoyo/aparte.ts'
import { REAL } from './apoyo/simulador.ts'

test.skip(!REAL, 'Solo con E2E_REAL=1')

const TELEFONO = devices['Pixel 7']!.userAgent
let web: Aparte
test.beforeAll(async () => { web = await webAparte() })
test.afterAll(() => web?.apagar())

test('cuenta a quien entra, no al dueño ni a los robots', async ({ browser }, info) => {
  const { viewport, isMobile, hasTouch } = info.project.use
  const entrar = async (userAgent: string) => {
    const contexto = await browser.newContext({ baseURL: web.url, locale: 'es', viewport, isMobile, hasTouch, userAgent })
    return contexto.newPage()
  }
  const aviso = (respuesta: { url(): string }) => respuesta.url().endsWith('/api/visits')

  const dueno = await entrar(TELEFONO)
  await abrir(dueno, '/privacidad')
  web.hacerDueno(await conCuenta(dueno))
  await dueno.goto('/panel?ver=estadisticas')
  await expect(dueno.getByText('Todavía no ha entrado nadie desde que contamos las visitas.')).toBeVisible()

  const persona = await entrar(TELEFONO)
  await Promise.all([persona.waitForResponse(aviso), abrir(persona, '/buscar?q=tigres')])
  await expect(persona.getByText('tigres').first()).toBeVisible()
  await Promise.all([persona.waitForResponse(aviso), persona.reload()])
  const robot = await entrar('Mozilla/5.0 (compatible; UnBot/1.0)')
  await Promise.all([robot.waitForResponse(aviso), abrir(robot)])

  await dueno.reload()
  const total = (nombre: string) => dueno.locator('dl > div').filter({ hasText: nombre }).locator('dd')
  for (const nombre of ['Hoy', 'Últimos 7 días', 'Últimos 30 días', 'Desde que contamos']) {
    await expect(total(nombre).first()).toHaveText('1persona1 visita')
  }
  await expect(dueno.getByRole('listitem').filter({ hasText: 'tigres' })).toContainText('No encontró nada')

  const dia = dueno.getByRole('slider', { name: 'Día' })
  await expect(dia).toHaveAttribute('aria-valuetext', 'Hoy: 1 persona, 1 visita')
  await dia.focus()
  await dueno.keyboard.press('ArrowLeft')
  await expect(dia).toHaveAttribute('aria-valuetext', /^\d+ \w+: 0 personas, 0 visitas$/)
  await dueno.getByText('Ver los números de cada día').click()
  await expect(dueno.getByRole('row')).toHaveCount(31)
  await sinDesborde(dueno)
})
