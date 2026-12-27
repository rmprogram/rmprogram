import type { ImageDetail } from '@vizora/shared'
import { absoluteUrl, isApp } from '../../lib/platform.ts'

export type ShareOutcome = 'shared' | 'copied' | 'cancelled'

export const hasSystemShare = () => isApp || typeof navigator.share === 'function'

/** Menú del sistema, o copiar el enlace donde no lo hay. Cancelar no es un error. */
export async function shareImage(image: ImageDetail): Promise<ShareOutcome> {
  const url = absoluteUrl(image.shareUrl)
  if (isApp) return (await import('./native.ts')).shareLink(image.title, url)
  if (!hasSystemShare()) {
    await navigator.clipboard.writeText(url)
    return 'copied'
  }
  try {
    await navigator.share({ title: image.title, url })
    return 'shared'
  } catch (error) {
    if ((error as Error).name === 'AbortError') return 'cancelled'
    throw error
  }
}

/** En la app guarda en la galería del teléfono. En la web baja el archivo. */
export async function saveToDevice(image: ImageDetail): Promise<void> {
  // Los módulos del teléfono se cargan solo en la app, para que no pesen en la web.
  if (isApp) return (await import('./native.ts')).saveToGallery(image)
  const link = document.createElement('a')
  link.href = absoluteUrl(image.downloadUrl)
  link.download = ''
  link.click()
}
