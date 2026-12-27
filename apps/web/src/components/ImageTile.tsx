import type { ImageCard } from '@vizora/shared'
import { memo, useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { observeTile } from '../lib/impressions.ts'
import { mediaUrl } from '../lib/platform.ts'
import { rememberOpened } from '../lib/use-page.ts'
import { cx } from './cx.ts'
import type { Tile } from './masonry-layout.ts'
import { TileSaveButton } from './SaveButton.tsx'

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
      className="group absolute top-0 left-0 overflow-hidden rounded-2xl [content-visibility:auto]"
      style={{ width: place.width, height: place.height, transform: `translate(${place.x}px, ${place.y}px)`, backgroundColor: card.color }}
    >
      <Link
        to={`/i/${card.id}`}
        state={{ card }}
        onClick={() => rememberOpened(key, card.id)}
        className="foco-interior relative block size-full rounded-2xl"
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
          className="absolute inset-x-0 bottom-0 hidden bg-linear-to-t from-black/80 via-black/50 to-transparent px-4 pt-16 pr-16 pb-4
            text-[15px] leading-snug font-semibold text-papel opacity-0 transition-opacity duration-150 group-hover:opacity-100 md:block"
        >
          {card.title}
        </span>
      </Link>
      <TileSaveButton card={card} />
    </li>
  )
})
