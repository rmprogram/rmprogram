import type { ImageDetail } from '@vizora/shared'
import { Download, Share2 } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { Button, buttonClass } from '../../components/Button.tsx'
import { Sheet } from '../../components/Sheet.tsx'
import { toast, toastError } from '../../components/toast-store.ts'
import { api } from '../../lib/api.ts'
import { RequestError } from '../../lib/http.ts'
import { absoluteUrl, isApp } from '../../lib/platform.ts'
import { NoPhotoAccess } from './errors.ts'
import { hasSystemShare, saveToDevice, shareImage } from './share.ts'

const ShareSheet = lazy(() => import('./ShareSheet.tsx').then((m) => ({ default: m.ShareSheet })))

/** Descargar y Compartir, uno al lado del otro dentro de la fila de acciones. */
export function ShareActions({ image }: { image: ImageDetail }) {
  const [sheet, setSheet] = useState(false)
  const [saving, setSaving] = useState(false)
  const [denied, setDenied] = useState<NoPhotoAccess>()
  const url = absoluteUrl(image.shareUrl)
  // El servidor suma los puntos. Si falla, a la persona no le cambia nada.
  const record = (kind: 'download' | 'share') => void api.event(kind, image.id).catch(() => {})

  /** El navegador no dice nada si la descarga falla: se pregunta aparte si la imagen sigue estando. */
  function downloaded() {
    record('download')
    void api.image(image.id).catch((error: unknown) => {
      if (error instanceof RequestError && error.status === 404) toastError(error)
    })
  }

  async function share() {
    if (!hasSystemShare()) return setSheet(true)
    try {
      if (await shareImage(image) !== 'cancelled') record('share')
    } catch {
      if (isApp) toast('No pudimos compartir. Inténtalo otra vez.', { tone: 'error' })
      else setSheet(true)
    }
  }

  async function save() {
    setSaving(true)
    try {
      await saveToDevice(image)
      toast('Guardada en tus fotos')
      record('download')
    } catch (error) {
      if (error instanceof NoPhotoAccess) setDenied(error)
      else toastError(error)
    } finally {
      setSaving(false)
    }
  }

  async function shareSaved(uri: string) {
    try {
      await (await import('./native.ts')).shareFile(uri)
      setDenied(undefined)
    } catch {
      toast('No pudimos compartir. Inténtalo otra vez.', { tone: 'error' })
    }
  }

  return (
    <>
      {isApp
        ? (
          <Button variant="soft" size="lg" className="flex-1" busy={saving} onClick={() => void save()}>
            {!saving && <Download aria-hidden className="size-5" />}Descargar
          </Button>
        )
        : (
          <a href={absoluteUrl(image.downloadUrl)} download onClick={downloaded} className={buttonClass('soft', 'lg', 'flex-1')}>
            <Download aria-hidden className="size-5" />Descargar
          </a>
        )}
      <Button size="lg" className="px-3.5" aria-label="Compartir" onClick={() => void share()}>
        <Share2 aria-hidden className="size-5" />
      </Button>
      {sheet && (
        <Suspense>
          <ShareSheet title={image.title} url={url} onShared={() => record('share')} onClose={() => setSheet(false)} />
        </Suspense>
      )}
      {denied && (
        <Sheet title="Sin permiso de fotos" onClose={() => setDenied(undefined)}>
          <p>{denied.message}</p>
          <Button variant="ink" size="lg" className="mt-5 w-full" onClick={() => void shareSaved(denied.fileUri)}>
            Compartir archivo
          </Button>
        </Sheet>
      )}
    </>
  )
}
