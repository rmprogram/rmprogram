import type { ImageDetail } from '@vizora/shared'
import { Download, Share } from '../../components/icons.ts'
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

/** Botón a todo el ancho dentro de una lista de opciones. */
export const LIST_ACTION = 'w-full justify-start gap-4 px-3'

/** Descargar y Compartir: uno al lado del otro, o uno debajo del otro en una lista. */
export function ShareActions({ image, list = false }: { image: ImageDetail; list?: boolean }) {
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

  const variant = list ? 'ghost' : 'soft'
  const icon = <Download aria-hidden className={list ? 'size-6' : 'size-5 max-[379px]:hidden'} />
  return (
    <>
      {isApp
        ? (
          <Button variant={variant} size="lg" className={list ? LIST_ACTION : undefined} busy={saving} onClick={() => void save()}>
            {!saving && icon}Descargar
          </Button>
        )
        : (
          <a href={absoluteUrl(image.downloadUrl)} download onClick={downloaded} className={buttonClass(variant, 'lg', list ? LIST_ACTION : undefined)}>
            {icon}Descargar
          </a>
        )}
      <Button variant="ghost" size="lg" className={list ? LIST_ACTION : 'px-3'} aria-label="Compartir" title={list ? undefined : 'Compartir'} onClick={() => void share()}>
        <Share aria-hidden className="size-6" />{list && 'Compartir'}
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
