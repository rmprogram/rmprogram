import { Link } from 'react-router'
import { ErrorNotice } from '../../components/ListState.tsx'
import { mediaUrl } from '../../lib/platform.ts'
import { useCategories } from '../../lib/use-categories.ts'
import { usePage } from '../../lib/use-page.ts'

const grid = 'grid grid-cols-2 gap-2 sm:grid-cols-3 md:gap-4 lg:grid-cols-4'

/** Todas las categorías con su portada. */
export function CategoryGrid() {
  usePage('Categorías')
  const { data, isError, error, refetch } = useCategories()
  return (
    <div className="mx-auto max-w-6xl px-2 pt-3 md:px-4 md:pt-4">
      <h1 tabIndex={-1} className="mb-3 px-1 text-2xl font-bold md:mb-6 md:text-center md:text-3xl">Categorías</h1>
      {isError && <ErrorNotice error={error} onRetry={() => void refetch()} />}
      {!data && !isError && (
        <div role="status" className={grid}>
          <span className="sr-only">Cargando categorías</span>
          {Array.from({ length: 10 }, (_, i) => (
            <span key={i} aria-hidden className="pulso block aspect-6/5 rounded-3xl bg-superficie" />
          ))}
        </div>
      )}
      {data && (
        <ul className={grid}>
          {data.map(({ id, name, cover }) => (
            <li key={id}>
              <Link to={`/buscar?categoria=${encodeURIComponent(id)}`} className="group relative block aspect-6/5 overflow-hidden rounded-3xl bg-tinta">
                {cover && (
                  <img
                    src={mediaUrl(cover.src.w640)}
                    alt=""
                    loading="lazy"
                    className="size-full object-cover transition-transform duration-300 group-hover:scale-104"
                  />
                )}
                <span className="absolute inset-0 flex items-end justify-center bg-linear-to-t from-black/75 via-black/30 to-black/10 p-4 text-center text-lg leading-tight font-bold text-papel md:p-5 md:text-xl">
                  {name}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
