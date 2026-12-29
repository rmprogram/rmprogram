import { existsSync } from 'node:fs'
import { brand } from '@vizora/shared'
import { expect, test } from 'vitest'
import { resetMail } from './emails.ts'

const link = 'https://vizora.example/recuperar?token=abc&x=1'
const mail = resetMail({ webUrl: 'https://vizora.example', link })

test('el correo de recuperación trae un botón con el enlace y el mismo enlace escrito', () => {
  const safe = link.replace('&', '&amp;')
  expect(mail.html).toMatch(new RegExp(`<a href="${safe.replace(/[?.]/g, '\\$&')}"[^>]*>Cambiar contraseña</a>`))
  expect(mail.html.split(safe).length - 1).toBe(3) // Botón, enlace de respaldo y su texto.
  expect(mail.text).toContain(link)
})

test('dice cuánto dura y qué hacer si no lo pediste, con y sin diseño', () => {
  for (const body of [mail.html, mail.text]) {
    expect(body).toMatch(/dura una hora/)
    expect(body).toMatch(/Si no lo pediste/)
  }
})

test('es liviano: una sola imagen, la del logo, que existe y no es SVG', () => {
  const images = [...mail.html.matchAll(/<img[^>]*src="([^"]+)"/g)].map((m) => m[1])
  expect(images).toEqual([`https://vizora.example${brand.logoMail}`])
  expect(brand.logoMail).toMatch(/\.png$/) // Gmail no muestra SVG.
  expect(existsSync(new URL(`../../../web/public${brand.logoMail}`, import.meta.url))).toBe(true)
  expect(mail.html).not.toMatch(/<script|<link|@import|background-image/)
  expect(Buffer.byteLength(mail.html)).toBeLessThan(6_000)
})
