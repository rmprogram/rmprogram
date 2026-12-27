import type { ImageCard } from '@vizora/shared'
import { memo, useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { observeTile } from '../lib/impressions.ts'
import { mediaUrl } from '../lib/platform.ts'
import { rememberOpened } from '../lib/use-page.ts'
import { cx } from './cx.ts'
import type { Tile } from './masonry-layout.ts'
import { TileSaveButton } from './SaveButton.tsx'
import { TileMenu } from './TileMenu.tsx'

/** Alto de la línea con el título y los tres puntos, bajo cada imagen. */
export const TILE_FOOTER = 32

type ImageTileProps = {
  card: ImageCard
  place: Tile
  /** Las primeras se piden enseguida; el resto, al acercarse. */
  priority?: boolean
}

export const srcSet = ({ src }: ImageCard) =>
  `${mediaUrl(src.w320)} 320w, ${mediaUrl(src.w640)} 640w, ${mediaUrl(src.w1080)} 1080w`

export const ImageTile = memo(function ImageTile({ card, place, priority = false }: ImageTileProps) {
  const ref = useRef<HTMLLIElement>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')
  const { key } = useLocation()

  useEffect(() => observeTile(ref.current!), [card.id])

  return (
    <li
      ref={ref}
      data-image={card.id}
      className="group absolute top-0 left-0 [content-visibility:auto]"
      style={{ width: place.width, height: place.height + TILE_FOOTER, transform: `translate(${place.x}px, ${place.y}px)` }}
    >
      <Link
        to={`/i/${card.id}`}
        state={{ card }}
        onClick={() => rememberOpened(key, card.id)}
        className="foco-interior relative block w-full overflow-hidden rounded-2xl"
        style={{ height: place.height, backgroundColor: card.color }}
      >
        <img
          src={mediaUrl(card.src.w640)}
          srcSet={srcSet(card)}
          sizes={`${Math.ceil(place.width)}px`}
          alt={card.alt}
          width={card.width}
          height={card.height}
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : 'auto'}
          decoding="async"
          draggable={false}
          // Si ya estaba en memoria se muestra sin transición, para que volver atrás no parpadee.
          ref={(img) => { if (img?.complete && img.naturalWidth) setState('ready') }}
          onLoad={() => setState('ready')}
          onError={() => setState('failed')}
          className={cx('size-full object-cover transition-opacity duration-200', state !== 'ready' && 'opacity-0')}
        />
        <span
          aria-hidden
          className="absolute inset-0 hidden bg-black/20 opacity-0 transition-opacity duration-150 group-hover:opacity-100 [@media(hover:hover)]:block"
        />
      </Link>
      <TileSaveButton card={card} />
      <div className="flex h-8 items-center pl-1.5">
        {/* El enlace ya dice qué hay en la imagen: aquí el título es para quien la ve. */}
        <span aria-hidden className="min-w-0 flex-1 truncate text-[13px] font-medium md:text-sm">{card.title}</span>
        <TileMenu card={card} />
      </div>
    </li>
  )
})
