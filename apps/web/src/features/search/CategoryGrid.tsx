import { Link } from 'react-router'
import { ErrorNotice } from '../../components/ListState.tsx'
import { mediaUrl } from '../../lib/platform.ts'
import { useCategories } from '../../lib/use-categories.ts'
import { usePage } from '../../lib/use-page.ts'

const grid = 'grid grid-cols-2 gap-x-2 gap-y-4 sm:grid-cols-3 md:gap-x-4 md:gap-y-6 lg:grid-cols-4 xl:grid-cols-5'

/** Todas las categorías con su portada. */
export function CategoryGrid() {
  usePage('Categorías')
  const { data, isError, error, refetch } = useCategories()
  return (
    <div className="px-2 pt-3 md:px-6 md:pt-4">
      <h1 tabIndex={-1} className="mb-3 px-1 text-2xl font-bold md:mb-5 md:px-0 md:text-3xl">Categorías</h1>
      {isError && <ErrorNotice error={error} onRetry={() => void refetch()} />}
      {!data && !isError && (
        <div role="status" className={grid}>
          <span className="sr-only">Cargando categorías</span>
          {Array.from({ length: 10 }, (_, i) => (
            <span key={i} aria-hidden className="pulso mb-8 block aspect-4/3 rounded-2xl bg-superficie" />
          ))}
        </div>
      )}
      {data && (
        <ul className={grid}>
          {data.map(({ id, name, cover }) => (
            <li key={id}>
              <Link to={`/buscar?categoria=${encodeURIComponent(id)}`} className="group block rounded-2xl">
                <span
                  className="block aspect-4/3 overflow-hidden rounded-2xl"
                  style={{ backgroundColor: cover?.color ?? 'var(--superficie)' }}
                >
                  {cover && (
                    <img
                      src={mediaUrl(cover.src.w640)}
                      alt=""
                      loading="lazy"
                      className="size-full object-cover transition-transform duration-300 group-hover:scale-104"
                    />
                  )}
                </span>
                <span className="mt-1.5 block px-1 font-semibold">{name}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
