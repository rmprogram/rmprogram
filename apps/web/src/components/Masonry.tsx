import type { ImageCard } from '@vizora/shared'
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { adSlot } from '../lib/ads.ts'
import { AdTile } from './AdTile.tsx'
import { ImageTile, TILE_FOOTER } from './ImageTile.tsx'
import { columnsFor, layoutMasonry, type Size } from './masonry-layout.ts'

/** Último ancho medido. Al volver atrás la altura es correcta desde el primer dibujo y el scroll puede restaurarse. */
let lastWidth = 0
const guessWidth = () => lastWidth || Math.max(280, document.documentElement.clientWidth - (window.innerWidth < 768 ? 16 : 72 + 32))

function useWidth(ref: RefObject<HTMLElement | null>): number {
  const [width, setWidth] = useState(guessWidth)
  useLayoutEffect(() => {
    const element = ref.current!
    const measure = () => {
      lastWidth = element.clientWidth || lastWidth
      setWidth(lastWidth)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [ref])
  return width
}

function useLayout(items: readonly Size[], width: number, ads = false) {
  const columns = columnsFor(width)
  const layout = useMemo(
    () => layoutMasonry(items, { width, columns, gap: columns === 2 ? 8 : 16, footer: TILE_FOOTER, ads }),
    [items, width, columns, ads],
  )
  return { ...layout, columns }
}

type MasonryProps = {
  items: ImageCard[]
  /** Se llama al acercarse al final. */
  onEndReached?: () => void
  label?: string
  /** Falso en listas que quedan debajo de otra cosa, como las parecidas. */
  priority?: boolean
  /** Falso donde no deben ir anuncios, como Favoritos. */
  ads?: boolean
}

export function Masonry({ items, onEndReached, label = 'Imágenes', priority = true, ads = true }: MasonryProps) {
  const ref = useRef<HTMLUListElement>(null)
  const sentinel = useRef<HTMLDivElement>(null)
  const { tiles, ads: adPlaces, height, columns } = useLayout(items, useWidth(ref), ads && Boolean(adSlot))
  const adAfter = useMemo(() => new Map(adPlaces.map(({ after, place }) => [after, place])), [adPlaces])
  const reached = useRef(onEndReached)
  useEffect(() => { reached.current = onEndReached })

  const active = Boolean(onEndReached)
  useEffect(() => {
    if (!active) return
    // Se vuelve a crear al cambiar la lista: si el final sigue cerca, avisa otra vez.
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) reached.current?.()
    }, { rootMargin: '1400px 0px' })
    observer.observe(sentinel.current!)
    return () => observer.disconnect()
  }, [active, items.length])

  return (
    <>
      <ul ref={ref} aria-label={label} className="relative w-full" style={{ height }}>
        {items.map((card, i) => {
          const ad = adAfter.get(i)
          return (
            <Fragment key={card.id}>
              <ImageTile card={card} place={tiles[i]!} priority={priority && i < columns * 2} />
              {/* Al girar el teléfono cambia de forma: hace falta otro anuncio. */}
              {ad && <AdTile key={columns} place={ad} />}
            </Fragment>
          )
        })}
      </ul>
      <div ref={sentinel} aria-hidden />
    </>
  )
}

const shapes: Size[] = [2, 3, 2, 1.4, 3, 2, 3, 1.4, 2, 3, 3, 2, 1.4, 2, 3].map((h) => ({ width: 2, height: h }))

/** Columnas de espera con la misma forma que tendrán las imágenes. */
export function MasonrySkeleton({ count = shapes.length }: { count?: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const items = useMemo(() => shapes.slice(0, count), [count])
  const { tiles, height } = useLayout(items, useWidth(ref))
  return (
    <div ref={ref} role="status" className="relative w-full" style={{ height }}>
      <span className="sr-only">Cargando imágenes</span>
      {tiles.map((tile, i) => (
        <span
          key={i}
          aria-hidden
          className="pulso absolute top-0 left-0 rounded-2xl bg-superficie"
          style={{ width: tile.width, height: tile.height, transform: `translate(${tile.x}px, ${tile.y}px)` }}
        />
      ))}
    </div>
  )
}
