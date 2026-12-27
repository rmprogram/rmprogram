import { useQuery } from '@tanstack/react-query'
import type { Board } from '@vizora/shared'
import { Link } from 'react-router'
import { cx } from '../../components/cx.ts'
import { ErrorNotice } from '../../components/ListState.tsx'
import { ago } from '../../lib/ago.ts'
import { mediaUrl } from '../../lib/platform.ts'
import { NothingSaved } from './FavoritesPage.tsx'
import { boardsQuery } from './favorites-query.ts'

const grid = 'grid grid-cols-2 gap-x-2 gap-y-5 sm:grid-cols-3 md:gap-x-4 md:gap-y-7 lg:grid-cols-4 xl:grid-cols-5'

/** Lo guardado, repartido solo en un tablero por tema. */
export function Boards() {
  const { data, isError, error, refetch } = useQuery(boardsQuery)
  if (isError && !data) return <ErrorNotice error={error} onRetry={() => void refetch()} />
  if (!data) {
    return (
      <div role="status" className={grid}>
        <span className="sr-only">Cargando tableros</span>
        {Array.from({ length: 6 }, (_, i) => <span key={i} aria-hidden className="pulso mb-12 block aspect-3/2 rounded-3xl bg-superficie" />)}
      </div>
    )
  }
  if (!data.length) return <NothingSaved />
  return (
    <ul aria-label="Tableros" className={grid}>
      {data.map((board) => (
        <li key={board.id}>
          <Link to={`/favoritos?tema=${encodeURIComponent(board.id)}`} className="group block rounded-3xl">
            <Collage covers={board.covers} />
            <span className="mt-2 block truncate px-2 leading-tight font-semibold">{board.name}</span>
            <span className="block truncate px-2 text-sm text-suave">
              {board.count} {board.count === 1 ? 'imagen' : 'imágenes'} <span className="ml-1">{ago(board.savedAt)}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** Una imagen grande y hasta dos chicas a la derecha. */
function Collage({ covers }: Pick<Board, 'covers'>) {
  return (
    <span className="grid aspect-3/2 grid-cols-3 grid-rows-2 gap-0.5 overflow-hidden rounded-3xl transition-opacity group-hover:opacity-90">
      {covers.map((cover, i) => (
        <img
          key={cover.id}
          src={mediaUrl(i === 0 ? cover.src.w640 : cover.src.w320)}
          alt=""
          loading="lazy"
          style={{ backgroundColor: cover.color }}
          className={cx('size-full min-h-0 object-cover', i === 0 ? cx('row-span-2', covers.length > 1 ? 'col-span-2' : 'col-span-3') : covers.length === 2 && 'row-span-2')}
        />
      ))}
    </span>
  )
}
