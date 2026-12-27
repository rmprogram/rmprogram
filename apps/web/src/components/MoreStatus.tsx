import { LoaderCircle } from 'lucide-react'
import type { ReactNode } from 'react'
import { MoreError } from './ListState.tsx'

type MoreStatusProps = { loading: boolean; error: unknown; onRetry: () => void; children?: ReactNode }

/** Final de una lista: cargando más, falla con "Reintentar" o lo que se quiera decir al terminar. */
export function MoreStatus({ loading, error, onRetry, children }: MoreStatusProps) {
  if (error && !loading) return <MoreError error={error} onRetry={onRetry} />
  if (loading) {
    return (
      <div role="status" className="grid h-28 place-items-center text-suave">
        <LoaderCircle aria-hidden className="size-7 animate-spin" />
        <span className="sr-only">Cargando más</span>
      </div>
    )
  }
  return children ? <div className="flex flex-col items-center gap-4 px-6 py-12 text-center">{children}</div> : null
}
