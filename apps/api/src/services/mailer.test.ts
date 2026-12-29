import { expect, test, vi } from 'vitest'
import { readEnv } from '../env.ts'
import { createMailer, useMailKey } from './mailer.ts'

const env = readEnv({
  NODE_ENV: 'production', PUBLIC_URL: 'https://vizora.example', BETTER_AUTH_SECRET: 'x'.repeat(40),
  BREVO_API_KEY: 'clave-de-correo', MAIL_FROM: 'hola@vizora.example',
})
const mail = { to: 'ana@prueba.test', subject: 'Cambia tu contraseña', text: 'https://vizora.example/recuperar?token=abc' }

test('manda el correo por Brevo con el remitente configurado', async () => {
  const request = vi.fn<typeof fetch>(async () => new Response('{"messageId":"1"}', { status: 201 }))
  await createMailer(env, request).send(mail)

  expect(request).toHaveBeenCalledOnce()
  const [url, init] = request.mock.calls[0]!
  expect(url).toBe('https://api.brevo.com/v3/smtp/email')
  expect(init?.method).toBe('POST')
  expect(new Headers(init?.headers).get('api-key')).toBe('clave-de-correo')
  expect(JSON.parse(String(init?.body))).toEqual({
    sender: { name: 'Vizora', email: 'hola@vizora.example' },
    to: [{ email: 'ana@prueba.test' }],
    subject: mail.subject,
    textContent: mail.text,
  })
})

test('con diseño manda también la versión sin formato', async () => {
  const request = vi.fn<typeof fetch>(async () => new Response('{"messageId":"1"}', { status: 201 }))
  await createMailer(env, request).send({ ...mail, html: '<p>Hola</p>' })
  expect(JSON.parse(String(request.mock.calls[0]![1]?.body))).toMatchObject({ textContent: mail.text, htmlContent: '<p>Hola</p>' })
})

test('si Brevo lo rechaza avisa el motivo sin el correo, el enlace ni la clave', async () => {
  const request = vi.fn<typeof fetch>(async () => Response.json(
    { code: 'unauthorized', message: 'ana@prueba.test clave-de-correo' }, { status: 401 }))
  const error = await createMailer(env, request).send(mail).catch((e: Error) => e)

  expect(error).toBeInstanceOf(Error)
  expect(String(error)).toMatch(/401.*unauthorized/)
  expect(String(error)).not.toMatch(/ana@|token=|clave-de-correo/)
})

test('la clave sola, sin remitente, no arranca', () => {
  expect(() => readEnv({ BREVO_API_KEY: 'clave-de-correo' })).toThrow('MAIL_FROM')
})

test('usa la clave sin enviar nada, para que Brevo no la apague por falta de uso', async () => {
  const request = vi.fn<typeof fetch>(async () => Response.json({ requests: 0 }))
  await useMailKey(env, request)

  expect(request).toHaveBeenCalledOnce()
  const [url, init] = request.mock.calls[0]!
  expect(url).toBe('https://api.brevo.com/v3/smtp/statistics/aggregatedReport?days=1')
  expect(init?.method ?? 'GET').toBe('GET')
  expect(init?.body).toBeUndefined()
  expect(new Headers(init?.headers).get('api-key')).toBe('clave-de-correo')
})

test('si la clave dejó de servir lo dice sin mostrarla', async () => {
  const request = vi.fn<typeof fetch>(async () => Response.json({ code: 'unauthorized', message: 'clave-de-correo' }, { status: 401 }))
  const error = await useMailKey(env, request).catch((e: Error) => e)
  expect(String(error)).toMatch(/401.*unauthorized/)
  expect(String(error)).not.toContain('clave-de-correo')
})

test('sin correos configurados no llama a nadie', async () => {
  const request = vi.fn<typeof fetch>()
  await useMailKey(readEnv({}), request)
  expect(request).not.toHaveBeenCalled()
})
