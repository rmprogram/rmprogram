import type { ImageDetail } from '@vizora/shared'
import { afterEach, expect, test, vi } from 'vitest'
import { imagePath, socialLinks } from './links.ts'
import { shareImage } from './share.ts'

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

test('la app solo abre enlaces de imagen', () => {
  expect(imagePath('https://ejemplo.test/i/abc_1-Z?x=1')).toBe('/i/abc_1-Z')
  expect(imagePath('https://ejemplo.test/i/abc/')).toBe('/i/abc')
  for (const link of ['https://ejemplo.test/panel', 'https://ejemplo.test/i/a/b', 'https://ejemplo.test/i/%2e%2e', 'javascript:alert(1)', 'nada']) {
    expect(imagePath(link)).toBeNull()
  }
})
