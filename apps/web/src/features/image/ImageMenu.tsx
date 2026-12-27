import type { ImageCard } from '@vizora/shared'
import { Dots, Flag } from '../../components/icons.ts'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Button } from '../../components/Button.tsx'

const ReportSheet = lazy(() => import('./ReportSheet.tsx').then((m) => ({ default: m.ReportSheet })))

/** Menú "⋯" de la imagen. */
export function ImageMenu({ image }: { image: Pick<ImageCard, 'id' | 'title'> }) {
  const [open, setOpen] = useState(false)
  const [reporting, setReporting] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const first = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    first.current?.focus()
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open])

  const close = () => { setOpen(false); trigger.current?.focus() }

  return (
    <div
      ref={root}
      className="relative"
      onKeyDown={(event) => {
        if (open && event.key === 'Escape') { event.stopPropagation(); close() }
        if (open && event.key === 'Tab') setOpen(false)
      }}
    >
      <Button
        ref={trigger}
        variant="ghost"
        size="icon"
        aria-label="Más opciones"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <Dots aria-hidden className="size-6" />
      </Button>
      {open && (
        <div role="menu" aria-label="Más opciones" className="subir absolute top-full right-0 z-30 mt-1 w-56 rounded-2xl border border-linea bg-elevado p-1.5 shadow-lg">
          <button
            ref={first}
            type="button"
            role="menuitem"
            onClick={() => { close(); setReporting(true) }}
            className="flex h-11 w-full items-center gap-3 rounded-xl px-3 text-left font-medium outline-offset-[-3px] hover:bg-superficie"
          >
            <Flag aria-hidden className="size-5 text-suave" />Reportar imagen
          </button>
        </div>
      )}
      {reporting && <Suspense><ReportSheet image={image} onClose={() => setReporting(false)} /></Suspense>}
    </div>
  )
}
