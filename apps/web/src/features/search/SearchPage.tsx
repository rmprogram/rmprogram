import { Search } from '../../components/icons.ts'
import { Link, useSearchParams } from 'react-router'
import { buttonClass } from '../../components/Button.tsx'
import { Notice } from '../../components/ListState.tsx'
import { useCategories } from '../../lib/use-categories.ts'
import { usePage } from '../../lib/use-page.ts'
import { FeedView } from '../home/FeedView.tsx'
import { CategoryGrid } from './CategoryGrid.tsx'
import { SearchResults } from './SearchResults.tsx'

export function SearchPage() {
  const [params] = useSearchParams()
  const q = params.get('q')?.trim()
  const category = params.get('categoria')?.trim()
  if (q) return <SearchResults key={q} q={q} />
  if (category) return <CategoryFeed key={category} id={category} />
  return <CategoryGrid />
}

function CategoryFeed({ id }: { id: string }) {
  const { data: categories } = useCategories()
  const name = categories?.find((category) => category.id === id)?.name
  const unknown = categories && !name
  usePage(name ?? (unknown ? 'Categoría no encontrada' : undefined))

  if (unknown) {
    return (
      <>
        <h1 tabIndex={-1} className="sr-only">Categoría no encontrada</h1>
        <Notice icon={Search} title="No encontramos esa categoría" text="Puede que ya no esté disponible.">
          <Link to="/buscar" className={buttonClass('ink')}>Ver categorías</Link>
        </Notice>
      </>
    )
  }
  return (
    <div className="px-2 md:px-4">
      <h1 tabIndex={-1} className="sr-only">{name ?? 'Categoría'}</h1>
      <FeedView category={id} />
    </div>
  )
}
