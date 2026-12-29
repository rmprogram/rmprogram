import { schema } from '@vizora/db'
import type { Me } from '@vizora/shared'
import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest'
import { APP_ORIGINS, createApp } from './app.ts'
import { readEnv } from './env.ts'
import { createHttpApp, errorOf, PASSWORD, WEB } from './testing-auth.ts'
import { createTestApp, insertImages } from './testing.ts'

let t: Awaited<ReturnType<typeof createHttpApp>>
beforeAll(async () => { t = await createHttpApp() })
afterAll(() => t.close())

const me = async (b: { get(path: string): Promise<Response> }) => await (await b.get('/me')).json() as Me
const userByEmail = async (email: string) => (await t.db.select().from(schema.user).where(eq(schema.user.email, email)))[0]

test('registro, sesión por cookie y salida', async () => {
  const b = t.browser()
  const response = await b.signUp('ana@prueba.test')
  expect(response.status).toBe(200)
  const cookie = response.headers.getSetCookie().join('\n')
  expect(cookie).toMatch(/HttpOnly/i)
  expect(cookie).toMatch(/SameSite=Lax/i)
  expect(cookie).not.toMatch(/Secure/i)
  expect((await me(b)).user).toMatchObject({ email: 'ana@prueba.test', name: 'ana', role: 'user' })

  expect((await b.post('/auth/sign-out')).status).toBe(200)
  expect((await me(b)).user).toBeNull()

  expect((await b.signIn('ANA@prueba.test')).status).toBe(200)
  expect((await me(b)).user?.email).toBe('ana@prueba.test')
})

test.each(APP_ORIGINS)('la app en %s entra con portador, sin cookies, y sale', async (origin) => {
  const b = t.browser({ origin, bearer: true })
  const email = `${origin.split(':')[0]}@prueba.test`
  const response = await b.signUp(email)
  expect(response.status).toBe(200)
  expect(response.headers.get('access-control-allow-origin')).toBe(origin)
  expect(response.headers.get('access-control-expose-headers')).toContain('set-auth-token')
  expect(b.state.token).toBeTruthy()
  expect((await me(b)).user?.email).toBe(email)
  expect((await b.post('/auth/sign-out')).status).toBe(200)
  expect((await me(b)).user).toBeNull()
})

test('un portador inventado o el token sin firma no abren sesión', async () => {
  const b = t.browser()
  const { token } = await (await b.signUp('firma@prueba.test')).json() as { token: string }
  for (const value of [token, `${token}.falso`, 'inventado']) {
    const r = await t.browser().send('GET', '/me', undefined, { authorization: `Bearer ${value}` })
    expect((await r.json() as Me).user).toBeNull()
  }
})

test('en producción la cookie es Secure', async () => {
  const p = await createHttpApp({
    NODE_ENV: 'production', PUBLIC_URL: 'https://vizora.example', BETTER_AUTH_SECRET: 'x'.repeat(40),
  })
  try {
    const r = await p.browser({ origin: 'https://vizora.example' }).signUp('p@prueba.test')
    expect(r.status).toBe(200)
    expect(r.headers.getSetCookie().join('\n')).toMatch(/Secure/)
  } finally { await p.close() }
})

test('contraseña corta, correo repetido y correo mal escrito se explican en español', async () => {
  const short = await t.browser().send('POST', '/auth/sign-up/email', { email: 'c@prueba.test', password: '1234567' })
  expect(short.status).toBe(400)
  expect(await errorOf(short)).toEqual({ code: 'clave-corta', message: 'La contraseña necesita al menos 8 caracteres.' })

  await t.browser().signUp('doble@prueba.test')
  const again = await t.browser().signUp('Doble@prueba.test')
  expect(again.status).toBe(422)
  expect((await errorOf(again)).code).toBe('correo-repetido')

  const bad = await t.browser().signUp('sin-arroba')
  expect(bad.status).toBe(400)
  expect((await errorOf(bad)).message).toMatch(/correo/i)
})

test('dos registros a la vez con el mismo correo dejan una cuenta y ningún error del servidor', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  const all = await Promise.all([1, 2].map(() => t.browser().signUp('carrera@prueba.test')))
  log.mockRestore()
  expect(all.map((r) => r.status).sort()).toEqual([200, 422])
})

test('el rol no se puede fijar desde el registro ni al editar la cuenta', async () => {
  await t.browser().signUp('listo@prueba.test', { role: 'owner' })
  expect((await userByEmail('listo@prueba.test'))?.role ?? 'user').toBe('user')

  const b = t.browser()
  await b.signUp('listo2@prueba.test')
  await b.post('/auth/update-user', { role: 'owner' })
  expect((await userByEmail('listo2@prueba.test'))!.role).toBe('user')
})

test('el nombre se recorta', async () => {
  const b = t.browser()
  await b.signUp('largo@prueba.test', { name: 'n'.repeat(5000) })
  expect((await me(b)).user!.name).toHaveLength(80)
})

test('un origen ajeno no puede usar la sesión', async () => {
  const b = t.browser()
  await b.signUp('origen@prueba.test')
  const r = await b.send('POST', '/auth/sign-out', {}, { origin: 'https://ajeno.example' })
  expect(r.status).toBe(403)
  expect((await errorOf(r)).code).toBe('origen')
  expect((await me(b)).user).not.toBeNull()
})

describe('límite de intentos', () => {
  test('diez claves malas en un minuto bloquean con 429, aun con la buena', async () => {
    await t.browser().signUp('bloqueo@prueba.test')
    const b = t.browser({ ip: '203.0.113.7' })
    for (let i = 0; i < 10; i++) expect((await b.signIn('bloqueo@prueba.test', 'equivocada')).status).toBe(401)
    const blocked = await b.signIn('bloqueo@prueba.test')
    expect(blocked.status).toBe(429)
    expect(Number(blocked.headers.get('x-retry-after'))).toBeGreaterThan(0)
    expect((await errorOf(blocked)).code).toBe('demasiados-intentos')
    expect((await t.browser().signIn('bloqueo@prueba.test')).status).toBe(200)
    expect((await t.db.select().from(schema.rateLimit)).some((r) => r.key.startsWith('203.0.113.7'))).toBe(true)
  })

  test('sin TRUST_PROXY, cambiar x-forwarded-for no evita el bloqueo', async () => {
    const d = await createHttpApp({ TRUST_PROXY: '' })
    try {
      const statuses = []
      for (let i = 0; i < 11; i++) statuses.push((await d.browser().signIn('nadie@prueba.test', 'equivocada')).status)
      expect(statuses.at(-1)).toBe(429)
    } finally { await d.close() }
  })

  test('con TRUST_PROXY solo cuenta la dirección que añadió el proxy', async () => {
    const statuses = []
    for (let i = 0; i < 11; i++) {
      statuses.push((await t.browser({ ip: `198.51.100.${i}, 203.0.113.99` }).signIn('nadie@prueba.test', 'equivocada')).status)
    }
    expect(statuses.at(-1)).toBe(429)
  })

  test('con TRUST_PROXY=first cuenta quien llama y no los saltos internos del hosting', async () => {
    const d = await createHttpApp({ TRUST_PROXY: 'first' })
    const enter = async (ip: string) => (await d.browser({ ip }).signIn('nadie@prueba.test', 'equivocada')).status
    try {
      const same = []
      for (let i = 0; i < 11; i++) same.push(await enter(`198.51.100.7, 203.0.113.${i}`))
      expect(same.at(-1)).toBe(429)
      expect(await enter('198.51.100.8, 203.0.113.1')).toBe(401)
    } finally { await d.close() }
  })
})

describe('recuperar contraseña', () => {
  test('responde igual exista o no el correo y el enlace sirve una sola vez', async () => {
    const owner = t.browser()
    await owner.signUp('olvido@prueba.test')
    t.mails.length = 0

    const known = await t.browser().post('/auth/request-password-reset', { email: 'olvido@prueba.test' })
    const unknown = await t.browser().post('/auth/request-password-reset', { email: 'nadie@prueba.test' })
    expect([known.status, unknown.status]).toEqual([200, 200])
    expect(await known.text()).toBe(await unknown.text())

    expect(t.mails).toHaveLength(1)
    expect(t.mails[0]!.to).toBe('olvido@prueba.test')
    const link = new URL(t.mails[0]!.text.match(/http\S+/)![0])
    expect(link.origin + link.pathname).toBe(`${WEB}/recuperar`)
    const token = link.searchParams.get('token')!
    expect(t.mails[0]!.html).toContain(`href="${link.href}"`)

    const reset = () => t.browser().post('/auth/reset-password', { token, newPassword: 'otra-clave-9' })
    expect((await reset()).status).toBe(200)
    const used = await reset()
    expect(used.status).toBe(400)
    expect((await errorOf(used)).code).toBe('enlace-vencido')
    expect((await me(owner)).user).toBeNull() // Cambiar la clave cierra las sesiones.
    expect((await t.browser().signIn('olvido@prueba.test', 'otra-clave-9')).status).toBe(200)
  })

  test('en producción sin proveedor dice que no puede enviar correos, exista o no la cuenta, y no muestra el enlace', async () => {
    const d = await createTestApp()
    const app = createApp({
      ...d, env: readEnv({ NODE_ENV: 'production', PUBLIC_URL: 'https://vizora.example', BETTER_AUTH_SECRET: 'x'.repeat(40) }),
    })
    const post = (path: string, json: unknown) => app.request(`/api${path}`, {
      method: 'POST', body: JSON.stringify(json), headers: { 'content-type': 'application/json' },
    })
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const out = vi.spyOn(console, 'log').mockImplementation(() => {})
    try {
      await post('/auth/sign-up/email', { email: 'prod@prueba.test', password: PASSWORD })
      const known = await post('/auth/request-password-reset', { email: 'prod@prueba.test' })
      const unknown = await post('/auth/request-password-reset', { email: 'nadie@prueba.test' })
      expect([known.status, unknown.status]).toEqual([503, 503])
      const answer = await known.text()
      expect(answer).toBe(await unknown.text())
      expect(JSON.parse(answer).error).toMatchObject({ code: 'sin-correo', message: expect.stringMatching(/no podemos enviar correos/i) })
      // El enlace queda creado: el dueño puede sacarlo de la base.
      expect(await d.db.select().from(schema.verification)).toHaveLength(1)
      const written = [...log.mock.calls, ...out.mock.calls].flat().join(' ')
      expect(written).toMatch(/no hay proveedor de correo/i)
      expect(written).not.toMatch(/token=/)
    } finally {
      log.mockRestore()
      out.mockRestore()
      await d.close()
    }
  })
})

test('borrar la cuenta elimina favoritos, eventos, vistas y visitante', async () => {
  const [imageId] = await insertImages(t.db, [{ title: 'Para borrar', categoryId: 'autos' }])
  const b = t.browser()
  await b.signUp('adios@prueba.test')
  expect((await b.put(`/favorites/${imageId}`)).status).toBe(200)
  const viewerId = b.state.viewerId!
  await t.db.insert(schema.impressions).values({ viewerId, imageId: imageId! })
  const { id } = (await userByEmail('adios@prueba.test'))!

  const wrong = await b.post('/auth/delete-user', { password: 'equivocada' })
  expect(wrong.status).toBe(400)
  expect((await errorOf(wrong)).code).toBe('clave-incorrecta')

  expect((await b.post('/auth/delete-user', { password: PASSWORD })).status).toBe(200)
  expect(await userByEmail('adios@prueba.test')).toBeUndefined()
  expect(await t.db.select().from(schema.favorites).where(eq(schema.favorites.userId, id))).toEqual([])
  expect(await t.db.select().from(schema.events).where(eq(schema.events.viewerId, viewerId))).toEqual([])
  expect(await t.db.select().from(schema.impressions).where(eq(schema.impressions.viewerId, viewerId))).toEqual([])
  expect(await t.db.select().from(schema.viewers).where(eq(schema.viewers.id, viewerId))).toEqual([])
  expect((await me(b)).user).toBeNull()
})

test('al registrarse, lo que hizo el visitante pasa a su cuenta', async () => {
  const [imageId] = await insertImages(t.db, [{ title: 'Vista', categoryId: 'autos' }])
  const b = t.browser()
  await b.put('/me/topics', { topics: ['autos', 'no-existe'] })
  const visitor = b.state.viewerId!
  await t.db.insert(schema.events).values({ viewerId: visitor, kind: 'open', imageId, points: 1 })
  await t.db.insert(schema.impressions).values({ viewerId: visitor, imageId: imageId! })

  await b.signUp('nueva@prueba.test')
  const after = await me(b)
  expect(after.viewerId).not.toBe(visitor)
  expect(after.topics).toEqual(['autos'])
  expect(await t.db.select().from(schema.events).where(eq(schema.events.viewerId, after.viewerId))).toHaveLength(1)
  expect(await t.db.select().from(schema.impressions).where(eq(schema.impressions.viewerId, after.viewerId))).toHaveLength(1)
})

test('sin sesión, el visitante de una cuenta se ignora y no se ve ni cambia nada', async () => {
  const b = t.browser()
  await b.signUp('mia@prueba.test')
  await b.put('/me/topics', { topics: ['moda'] })
  const own = (await me(b)).viewerId

  const intruder = t.browser()
  intruder.state.viewerId = own
  const seen = await me(intruder)
  expect(seen.viewerId).not.toBe(own)
  expect(seen).toMatchObject({ user: null, topics: [] })
  intruder.state.viewerId = own
  await intruder.put('/me/topics', { topics: ['autos'] })
  expect((await me(b)).topics).toEqual(['moda'])
})
