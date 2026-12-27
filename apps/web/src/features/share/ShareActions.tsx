import type { ImageDetail } from '@vizora/shared'
import { Download, Share2 } from 'lucide-react'
import { Button, buttonClass } from '../../components/Button.tsx'
import { toast } from '../../components/toast-store.ts'
import { api } from '../../lib/api.ts'
import { absoluteUrl } from '../../lib/platform.ts'

/**
 * Descargar y Compartir, uno al lado del otro dentro de la fila de acciones.
 * Versión mínima: el área de descargas la completa con el menú del teléfono y la galería.
 */
export function ShareActions({ image }: { image: ImageDetail }) {
  async function share() {
    const url = absoluteUrl(image.shareUrl)
    try {
      await navigator.clipboard.writeText(url)
      toast('Enlace copiado')
      void api.event('share', image.id).catch(() => {})
    } catch {
      toast('No pudimos copiar el enlace', { tone: 'error' })
    }
  }

  return (
    <>
      <a
        href={absoluteUrl(image.downloadUrl)}
        download
        onClick={() => void api.event('download', image.id).catch(() => {})}
        className={buttonClass('soft', 'lg', 'flex-1')}
      >
        <Download aria-hidden className="size-5" />Descargar
      </a>
      <Button size="lg" className="px-3.5" aria-label="Compartir" onClick={() => void share()}>
        <Share2 aria-hidden className="size-5" />
      </Button>
    </>
  )
}
