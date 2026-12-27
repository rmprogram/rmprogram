import type { ImageCard } from '@vizora/shared'
import { toggleSaved } from '../features/favorites/save.ts'
import { useSaved } from '../features/favorites/saved-store.ts'
import { Button, buttonClass } from './Button.tsx'

/** Sobre la tarjeta al pasar el ratón. En pantallas táctiles se guarda desde los tres puntos. */
export function TileSaveButton({ card }: { card: ImageCard }) {
  const saved = useSaved(card)
  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={`Guardar ${card.title}`}
      onClick={() => void toggleSaved(card)}
      className={buttonClass(saved ? 'ink' : 'primary', 'lg', 'absolute! top-3 right-3 hidden! opacity-0 transition-opacity '
        + 'group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:hover)]:inline-flex!')}
    >
      {saved ? 'Guardada' : 'Guardar'}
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
      {saved ? 'Guardada' : 'Guardar'}
    </Button>
  )
}
