import { RefreshCw } from 'lucide-react'
import { useLocation, useSearchParams } from 'react-router'
import { buttonClass } from '../components/Button.tsx'
import { cx } from '../components/cx.ts'
import { renewStore } from '../features/home/renew.ts'
import { ChipsRow } from './ChipsRow.tsx'

/** Categorías y botón de renovar. Vive fuera de las pantallas para que la fila no salte al cambiar de categoría. */
export function FeedBar() {
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  const renew = renewStore.use()
  if (pathname !== '/' && !(pathname === '/buscar' && params.get('categoria'))) return null
  return (
    <div className="sticky top-[env(safe-area-inset-top)] z-20 flex items-center bg-fondo pb-1 md:static md:pb-2">
      <ChipsRow />
      <button
        type="button"
        aria-disabled={!renew || renew.busy}
        aria-label="Renovar imágenes"
        title="Renovar imágenes"
        onClick={() => { if (renew && !renew.busy) renew.run() }}
        className={buttonClass('ghost', 'icon', 'mr-1.5 md:mr-6 md:w-auto md:px-4')}
      >
        <RefreshCw aria-hidden className={cx('size-5', renew?.busy && 'animate-spin')} />
        <span aria-hidden className="hidden md:inline">Renovar</span>
      </button>
    </div>
  )
}
