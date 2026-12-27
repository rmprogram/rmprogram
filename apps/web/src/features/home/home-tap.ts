import type { MouseEvent } from 'react'
import { useLocation } from 'react-router'
import { renewStore } from './renew.ts'

/** Tocar Inicio estando en el inicio sube al principio. Si ya estás arriba, trae otras imágenes. */
export function useHomeTap() {
  const { pathname } = useLocation()
  return (event: MouseEvent) => {
    if (pathname !== '/' || event.metaKey || event.ctrlKey) return
    event.preventDefault()
    if (window.scrollY > 0) {
      const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      window.scrollTo({ top: 0, behavior: calm || window.scrollY > 6000 ? 'auto' : 'smooth' })
    } else renewStore.get()?.run()
  }
}
