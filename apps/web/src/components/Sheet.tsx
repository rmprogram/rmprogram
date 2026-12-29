import { X } from './icons.ts'
import { useEffect, useId, useRef, type ReactNode } from 'react'
import { Button } from './Button.tsx'
import { cx } from './cx.ts'
import { placeUnder } from './place-under.ts'

type SheetProps = {
  title: string
  /** Título al centro. */
  center?: boolean
  /** En computadora sale pegado a este elemento, sin oscurecer la página. */
  anchor?: Element | null
  onClose: () => void
  children: ReactNode
}

/**
 * Ventana sobre la pantalla actual: sube desde abajo en el celular y se centra en
 * computadora. `<dialog>` ya encierra el foco, cierra con Escape y lo devuelve al salir.
 */
export function Sheet({ title, center, anchor, onClose, children }: SheetProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = ref.current!
    // Al quitar el diálogo del todo el navegador no devuelve el foco; se hace a mano.
    const before = document.activeElement as HTMLElement | null
    dialog.showModal()
    document.documentElement.style.overflow = 'hidden'
    return () => {
      document.documentElement.style.overflow = ''
      dialog.close()
      if (before?.isConnected) before.focus({ preventScroll: true })
    }
  }, [])

  useEffect(() => {
    if (!anchor) return
    const dialog = ref.current!
    const place = () => {
      const { x, y } = placeUnder(
        anchor.getBoundingClientRect(),
        { width: dialog.offsetWidth, height: dialog.offsetHeight },
        { width: innerWidth, height: innerHeight },
      )
      dialog.style.setProperty('--x', `${x}px`)
      dialog.style.setProperty('--y', `${y}px`)
    }
    // También cuando cambia el contenido: un aviso o el menú de otro tamaño.
    const watch = new ResizeObserver(place)
    watch.observe(dialog)
    addEventListener('resize', place)
    place()
    return () => { watch.disconnect(); removeEventListener('resize', place) }
  }, [anchor])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); onClose() }}
      // Solo el fondo oscuro es el propio diálogo; el contenido va dentro.
      onPointerDown={(event) => { if (event.target === event.currentTarget) onClose() }}
      className={cx(
        'subir m-auto mb-0 w-full max-w-none overscroll-contain rounded-t-3xl bg-elevado text-texto shadow-lg sm:max-w-md sm:rounded-3xl',
        anchor
          ? 'sm:top-(--y) sm:right-auto sm:bottom-auto sm:left-(--x) sm:m-0 sm:shadow-[0_0_24px_rgb(0_0_0/0.18)] sm:backdrop:bg-transparent'
          : 'sm:mb-auto',
      )}
    >
      <div className="max-h-[88dvh] overflow-y-auto px-5 pt-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:p-7">
        <div className={cx('mb-4 flex justify-between gap-4', center ? 'items-center' : 'items-start')}>
          <h2 id={titleId} className={center ? 'flex-1 pl-13 text-center text-xl leading-tight font-bold' : 'pt-1.5 text-2xl leading-tight font-bold'}>{title}</h2>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Cerrar" className={center ? '-my-1 -mr-2' : '-mt-0.5 -mr-2'}>
            <X aria-hidden className="size-6" />
          </Button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
