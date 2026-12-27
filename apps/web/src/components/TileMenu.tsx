import type { ImageCard } from '@vizora/shared'
import { lazy, Suspense, useState } from 'react'
import { Dots } from './icons.ts'

const TileSheet = lazy(() => import('../features/image/TileSheet.tsx').then((m) => ({ default: m.TileSheet })))
const ReportSheet = lazy(() => import('../features/image/ReportSheet.tsx').then((m) => ({ default: m.ReportSheet })))

/** Los tres puntos debajo de cada imagen. */
export function TileMenu({ card }: { card: ImageCard }) {
  const [open, setOpen] = useState<'opciones' | 'reporte'>()
  const close = () => setOpen(undefined)
  return (
    <>
      <button
        type="button"
        aria-label={`Opciones de ${card.title}`}
        aria-haspopup="dialog"
        onClick={() => setOpen('opciones')}
        // Más alto que la línea para que sea fácil acertar con el dedo.
        className="relative -my-1.5 grid h-11 w-10 shrink-0 place-items-center outline-offset-[-3px]"
      >
        <Dots aria-hidden className="size-5.5" />
      </button>
      {open && (
        <Suspense>
          {open === 'opciones'
            ? <TileSheet card={card} onClose={close} onReport={() => setOpen('reporte')} />
            : <ReportSheet image={card} onClose={close} />}
        </Suspense>
      )}
    </>
  )
}
