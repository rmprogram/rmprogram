import { useEffect } from 'react'
import { cx } from './cx.ts'
import { toastStore } from './toast-store.ts'

/** Aviso breve. Vive una sola vez en la estructura de la página. */
export function Toast() {
  const current = toastStore.use()

  useEffect(() => {
    if (!current) return
    const timer = setTimeout(() => toastStore.set(null), current.action ? 7000 : 3500)
    return () => clearTimeout(timer)
  }, [current])

  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-4 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-50 flex justify-center md:bottom-8"
    >
      {current && (
        <div
          key={current.id}
          className={cx(
            'subir pointer-events-auto flex max-w-md items-center gap-3 rounded-2xl bg-texto py-1.5 pl-5 font-medium text-fondo shadow-md',
            current.action ? 'pr-1.5' : 'pr-5',
          )}
        >
          <span className="py-2 text-[15px] leading-snug">{current.message}</span>
          {current.action && (
            <button
              type="button"
              className="h-11 shrink-0 rounded-xl px-3 font-bold underline underline-offset-4 outline-offset-[-3px]"
              onClick={() => { toastStore.set(null); current.action!.run() }}
            >
              {current.action.label}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
