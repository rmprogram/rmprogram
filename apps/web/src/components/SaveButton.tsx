import type { ImageCard } from '@vizora/shared'
import { Heart } from 'lucide-react'
import { toggleSaved } from '../features/favorites/save.ts'
import { useSaved } from '../features/favorites/saved-store.ts'
import { Button } from './Button.tsx'
import { cx } from './cx.ts'

/** Botón redondo sobre la tarjeta. Con ratón aparece al pasar por encima; en el celular siempre está. */
export function TileSaveButton({ card }: { card: ImageCard }) {
  const saved = useSaved(card)
  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={`Guardar ${card.title}`}
      onClick={() => void toggleSaved(card)}
      className={cx(
        'absolute right-0 bottom-0 grid size-11 place-items-center rounded-full outline-offset-[-3px] transition-opacity duration-150 md:right-1.5 md:bottom-1.5',
        !saved && 'focus-visible:opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:focus-visible:opacity-100',
      )}
    >
      <span className="grid size-8 place-items-center rounded-full bg-papel text-tinta shadow-sm md:size-10">
        <Heart aria-hidden className={cx('size-[18px] md:size-5', saved && 'fill-[var(--marca-acento)] text-[var(--marca-acento)]')} />
      </span>
    </button>
  )
}

export function SaveButton({ card, className }: { card: ImageCard; className?: string }) {
  const saved = useSaved(card)
  return (
    <Button
      variant={saved ? 'ink' : 'primary'}
      size="lg"
      aria-pressed={saved}
      onClick={() => void toggleSaved(card)}
      className={className}
    >
      <Heart aria-hidden className={cx('size-5', saved && 'fill-current')} />
      {saved ? 'Guardada' : 'Guardar'}
    </Button>
  )
}
