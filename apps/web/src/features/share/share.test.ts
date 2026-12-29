import type { ImageDetail } from '@vizora/shared'
import { afterEach, expect, test, vi } from 'vitest'
import { imagePath, messengerLink, socialLinks } from './links.ts'
import { shareImage } from './share.ts'
import { placeUnder } from '../../components/place-under.ts'

const image = { id: 'abc', title: 'Cocina & café', shareUrl: 'https://ejemplo.test/i/abc' } as ImageDetail

afterEach(() => vi.unstubAllGlobals())

test('usa el menú del sistema cuando existe', async () => {
  const share = vi.fn(async () => {})
  vi.stubGlobal('navigator', { share })
  vi.stubGlobal('window', { location: { origin: 'https://ejemplo.test' } })
  expect(await shareImage(image)).toBe('shared')
  expect(share).toHaveBeenCalledWith({ title: image.title, url: image.shareUrl })
})

test('cerrar el menú es cancelar, no un error', async () => {
  vi.stubGlobal('navigator', { share: async () => { throw new DOMException('no', 'AbortError') } })
  vi.stubGlobal('window', { location: { origin: 'https://ejemplo.test' } })
  expect(await shareImage(image)).toBe('cancelled')
})

test('sin menú copia el enlace completo', async () => {
  const writeText = vi.fn(async () => {})
  vi.stubGlobal('navigator', { clipboard: { writeText } })
  vi.stubGlobal('window', { location: { origin: 'https://ejemplo.test' } })
  expect(await shareImage({ ...image, shareUrl: '/i/abc' })).toBe('copied')
  expect(writeText).toHaveBeenCalledWith('https://ejemplo.test/i/abc')
})

test('los enlaces de redes llevan el texto codificado', () => {
  const links = socialLinks(image.title, image.shareUrl)
  expect(links.map((l) => l.name)).toEqual(['WhatsApp', 'Facebook', 'X'])
  for (const { href } of links) expect(new URL(href).protocol).toBe('https:')
  expect(new URL(links[0]!.href).searchParams.get('text')).toBe(`${image.title} ${image.shareUrl}`)
  expect(new URL(links[2]!.href).searchParams.get('url')).toBe(image.shareUrl)
})

test('Messenger recibe el enlace en el teléfono; en computadora se abre la bandeja', () => {
  const phone = messengerLink(image.shareUrl, 'Mozilla/5.0 (Linux; Android 15) Mobile')
  expect(phone).toBe(`fb-messenger://share/?link=${encodeURIComponent(image.shareUrl)}`)
  expect(messengerLink(image.shareUrl, 'Mozilla/5.0 (Windows NT 10.0)')).toBe('https://www.facebook.com/messages/')
})

test('el recuadro queda bajo el botón, sin salirse de la pantalla', () => {
  const screen = { width: 1000, height: 800 }
  const box = { width: 400, height: 300 }
  const button = (left: number, top: number) => ({ left, top, right: left + 40, bottom: top + 40 })
  expect(placeUnder(button(480, 100), box, screen)).toEqual({ x: 300, y: 148 })
  expect(placeUnder(button(0, 100), box, screen).x).toBe(12)
  expect(placeUnder(button(960, 100), box, screen).x).toBe(588)
  // Sin lugar abajo, sube encima del botón.
  expect(placeUnder(button(480, 700), box, screen).y).toBe(392)
  // Sin lugar en ninguno de los dos lados, se queda dentro.
  expect(placeUnder(button(480, 300), box, { width: 1000, height: 500 }).y).toBe(188)
})

test('la app solo abre enlaces de imagen', () => {
  expect(imagePath('https://ejemplo.test/i/abc_1-Z?x=1')).toBe('/i/abc_1-Z')
  expect(imagePath('https://ejemplo.test/i/abc/')).toBe('/i/abc')
  for (const link of ['https://ejemplo.test/panel', 'https://ejemplo.test/i/a/b', 'https://ejemplo.test/i/%2e%2e', 'javascript:alert(1)', 'nada']) {
    expect(imagePath(link)).toBeNull()
  }
})
