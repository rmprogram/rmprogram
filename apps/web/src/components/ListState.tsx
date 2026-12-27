import { CloudOff, RefreshCw, WifiOff, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { isOffline } from '../lib/http.ts'
import { Button } from './Button.tsx'

type NoticeProps = { icon: LucideIcon; title: string; text?: string; children?: ReactNode }

/** Mensaje centrado para listas vacías, errores y páginas sin contenido. */
export function Notice({ icon: Icon, title, text, children }: NoticeProps) {
  return (
    <div className="mx-auto flex max-w-sm flex-col items-center px-6 py-16 text-center md:py-24">
      <span className="mb-5 grid size-16 place-items-center rounded-2xl bg-superficie text-suave">
        <Icon aria-hidden className="size-7" />
      </span>
      <h2 className="text-xl font-bold">{title}</h2>
      {text && <p className="mt-2 text-suave">{text}</p>}
      {children && <div className="mt-6 flex flex-wrap justify-center gap-3">{children}</div>}
    </div>
  )
}

/** Falla de una lista entera. */
export function ErrorNotice({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const offline = isOffline(error)
  return (
    <div role="alert">
      <Notice
        icon={offline ? WifiOff : CloudOff}
        title={offline ? 'Sin conexión' : 'No pudimos cargar esto'}
        text={offline ? 'Revisa tu internet e inténtalo otra vez.' : error instanceof Error ? error.message : undefined}
      >
        <Button variant="ink" onClick={onRetry}><RefreshCw aria-hidden className="size-4.5" />Reintentar</Button>
      </Notice>
    </div>
  )
}

/** Falla al cargar más: lo ya cargado se queda. */
export function MoreError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 px-4 py-8 text-center">
      <p className="text-suave">{error instanceof Error ? error.message : 'No pudimos cargar más.'}</p>
      <Button onClick={onRetry}>Reintentar</Button>
    </div>
  )
}
