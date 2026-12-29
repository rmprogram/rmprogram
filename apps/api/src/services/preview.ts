import type { Storage } from '@vizora/media'
import { createHmac, timingSafeEqual } from 'node:crypto'

const sign = (secret: string, id: string) => createHmac('sha256', secret).update(`vista:${id}`).digest('base64url')

/**
 * Dirección del archivo para el panel. Lo que no está publicado lleva una firma, porque sin ella no se sirve.
 * Va en el enlace y no en la sesión: en la app, las imágenes se piden sin las credenciales.
 */
export function panelUrl(storage: Storage, secret: string, image: { id: string; status: string; key: string | null }): string {
  if (!image.key) return ''
  const url = storage.url(image.key)
  return image.status === 'published' ? url : `${url}?ver=${sign(secret, image.id)}`
}

export function canPreview(secret: string, id: string, signature: string | undefined): boolean {
  const given = Buffer.from(signature ?? '')
  const expected = Buffer.from(sign(secret, id))
  return given.length === expected.length && timingSafeEqual(given, expected)
}
