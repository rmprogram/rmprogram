import { Link, useLocation, useSearchParams } from 'react-router'
import { buttonClass } from '../components/Button.tsx'
import { cx } from '../components/cx.ts'
import { Refresh } from '../components/icons.ts'
import { Logo } from '../components/Logo.tsx'
import { useHomeTap } from '../features/home/home-tap.ts'
import { renewStore } from '../features/home/renew.ts'
import { ChipsRow } from './ChipsRow.tsx'

/** Pestañas y botón de renovar. Vive fuera de las pantallas para que la fila no salte al cambiar de categoría. */
export function FeedBar() {
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  const renew = renewStore.use()
  const onHomeTap = useHomeTap()
  if (pathname !== '/' && !(pathname === '/buscar' && params.get('categoria'))) return null
  return (
    <div className="sticky top-[env(safe-area-inset-top)] z-20 mt-[env(safe-area-inset-top)] flex items-center bg-fondo py-1 md:static md:mt-0 md:pt-0 md:pb-3">
      <Link to="/" onClick={onHomeTap} className="ml-1.5 grid size-11 shrink-0 place-items-center rounded-2xl md:hidden">
        <Logo className="[&>img]:size-8" />
      </Link>
      <ChipsRow />
      <button
        type="button"
        aria-disabled={!renew || renew.busy}
        aria-label="Renovar imágenes"
        title="Renovar imágenes"
        onClick={() => { if (renew && !renew.busy) renew.run() }}
        className={buttonClass('ghost', 'icon', 'mr-1.5 md:mr-4')}
      >
        <Refresh aria-hidden className={cx('size-5.5', renew?.busy && 'animate-spin')} />
      </button>
    </div>
  )
}
