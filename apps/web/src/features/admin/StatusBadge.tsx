import type { ImageStatus } from '@vizora/shared'
import { Ban, Clock, Eye, EyeOff, type Icon } from '../../components/icons.ts'
import { cx } from '../../components/cx.ts'
import { mediaUrl } from '../../lib/platform.ts'

export const STATUS_LABELS: Record<ImageStatus, [string, Icon]> = {
  review: ['Por revisar', Clock],
  published: ['Publicada', Eye],
  hidden: ['Oculta', EyeOff],
  rejected: ['Rechazada', Ban],
}

/** Miniatura con su estado encima. Las que se quitaron salen apagadas. */
export function Thumb({ image }: { image: { thumb: string; alt: string; color: string; status: ImageStatus } }) {
  const [label, Icon] = STATUS_LABELS[image.status]
  return (
    <div className="relative aspect-[3/4] overflow-hidden rounded-2xl" style={{ background: image.color }}>
      {image.thumb && (
        <img
          src={mediaUrl(image.thumb)} alt={image.alt} loading="lazy" decoding="async"
          className={cx('size-full object-cover', (image.status === 'hidden' || image.status === 'rejected') && 'opacity-40 grayscale')}
        />
      )}
      <span className="absolute top-2 left-2 flex items-center gap-1.5 rounded-lg bg-papel px-2 py-1 text-xs font-bold text-tinta">
        <Icon aria-hidden className="size-3.5" />{label}
      </span>
    </div>
  )
}
