import { brand } from '@vizora/shared'
import { useEffect } from 'react'
import { useLocation, useNavigationType } from 'react-router'

/** Última imagen abierta desde cada entrada del historial, para devolverle el foco al volver. */
const opened = new Map<string, string>()
export const rememberOpened = (locationKey: string, imageId: string) => void opened.set(locationKey, imageId)

let firstPage = true

/** Pone el título del navegador y lleva el foco al sitio correcto después de navegar. */
export function usePage(title: string | undefined): void {
  const { key, state } = useLocation()
  const type = useNavigationType()

  useEffect(() => {
    if (title !== undefined) document.title = title ? `${title} | ${brand.name}` : `${brand.name}: ${brand.tagline}`
  }, [title])

  useEffect(() => {
    if (firstPage) { firstPage = false; return }
    if ((state as { keepFocus?: boolean } | null)?.keepFocus) return
    const tile = type === 'POP' && opened.get(key)
    const target = (tile && document.querySelector<HTMLElement>(`[data-image="${CSS.escape(tile)}"] a`))
      || document.querySelector<HTMLElement>('main h1')
    target?.focus({ preventScroll: true })
  }, [key, type, state])
}
