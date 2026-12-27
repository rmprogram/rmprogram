import type { ImageCard } from '@vizora/shared'
import { Button } from '../../components/Button.tsx'
import { Flag, Heart } from '../../components/icons.ts'
import { MoreError } from '../../components/ListState.tsx'
import { Sheet } from '../../components/Sheet.tsx'
import { toggleSaved } from '../favorites/save.ts'
import { useSaved } from '../favorites/saved-store.ts'
import { LIST_ACTION, ShareActions } from '../share/ShareActions.tsx'
import { useImage } from './use-image.ts'

type TileSheetProps = { card: ImageCard; onClose: () => void; onReport: () => void }

/** Guardar, descargar, compartir y reportar sin salir de la cuadrícula. */
export function TileSheet({ card, onClose, onReport }: TileSheetProps) {
  const saved = useSaved(card)
  const { data, error, isError, refetch } = useImage(card.id)
  return (
    <Sheet title={card.title} onClose={onClose}>
      <div className="-mx-3 -mb-2 flex flex-col">
        <Button variant="ghost" size="lg" className={LIST_ACTION} onClick={() => { onClose(); void toggleSaved(card) }}>
          <Heart aria-hidden className="size-6" weight={saved ? 'fill' : 'bold'} />{saved ? 'Quitar de Favoritos' : 'Guardar'}
        </Button>
        {data && <ShareActions image={data} list />}
        {!data && (isError
          ? <MoreError error={error} onRetry={() => void refetch()} />
          : <span aria-hidden className="pulso mx-3 my-2 h-20 rounded-2xl bg-superficie" />)}
        <Button variant="ghost" size="lg" className={LIST_ACTION} onClick={onReport}>
          <Flag aria-hidden className="size-6" />Reportar imagen
        </Button>
      </div>
    </Sheet>
  )
}
