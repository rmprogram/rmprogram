import { useInfiniteQuery } from '@tanstack/react-query'
import { Search } from '../../components/icons.ts'
import { useMemo } from 'react'
import { Link } from 'react-router'
import { buttonClass } from '../../components/Button.tsx'
import { ErrorNotice, Notice } from '../../components/ListState.tsx'
import { Masonry, MasonrySkeleton } from '../../components/Masonry.tsx'
import { MoreStatus } from '../../components/MoreStatus.tsx'
import { api } from '../../lib/api.ts'
import { keys } from '../../lib/query.ts'
import { uniqueItems } from '../../lib/unique-items.ts'
import { usePage } from '../../lib/use-page.ts'
import { CreatePanel } from './CreatePanel.tsx'

export function SearchResults({ q }: { q: string }) {
  usePage(q)
  const query = useInfiniteQuery({
    queryKey: keys.search(q),
    queryFn: ({ pageParam, signal }) => api.search(q, pageParam, { signal }),
    initialPageParam: 0,
    getNextPageParam: (last) => last.nextOffset ?? undefined,
    staleTime: 5 * 60_000,
  })
  const items = useMemo(() => query.data && uniqueItems(query.data.pages), [query.data])
  const canCreate = query.data?.pages[0]?.canCreate ?? false
  const ready = query.hasNextPage && !query.isFetching && !query.isFetchNextPageError

  return (
    <div className="px-2 md:px-4">
      <h1 tabIndex={-1} className="px-1 pt-3 pb-4 text-xl leading-snug font-bold wrap-anywhere md:px-0 md:pt-2 md:pb-5 md:text-3xl">
        <span className="font-medium text-suave">Resultados para </span>{q}
      </h1>
      {query.isError && !items && <ErrorNotice error={query.error} onRetry={() => void query.refetch()} />}
      {!items && !query.isError && <MasonrySkeleton />}
      {items && (
        <>
          {canCreate && <CreatePanel q={q} empty={!items.length} />}
          {!items.length && !canCreate && (
            <Notice icon={Search} title="No encontramos imágenes de eso" text="Prueba con otras palabras o mira por categoría.">
              <Link to="/buscar" className={buttonClass('ink')}>Ver categorías</Link>
            </Notice>
          )}
          <Masonry items={items} label="Resultados" onEndReached={ready ? () => void query.fetchNextPage() : undefined} />
          <MoreStatus
            loading={query.isFetchingNextPage}
            error={query.isFetchNextPageError && query.error}
            onRetry={() => void query.fetchNextPage()}
          />
        </>
      )}
    </div>
  )
}
