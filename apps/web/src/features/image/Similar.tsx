import { Masonry, MasonrySkeleton } from '../../components/Masonry.tsx'
import { MoreError } from '../../components/ListState.tsx'
import { MoreStatus } from '../../components/MoreStatus.tsx'
import { useSimilar } from './use-image.ts'

/** Parecidas, debajo de la imagen abierta. */
export function Similar({ id }: { id: string }) {
  const { query, items } = useSimilar(id)
  // Sin parecidas no hace falta decir nada: la imagen es lo importante.
  if (items && !items.length) return null
  const ready = query.hasNextPage && !query.isFetching && !query.isFetchNextPageError
  return (
    <section aria-labelledby="parecidas" className="px-2 pt-8 md:px-4 md:pt-12">
      <h2 id="parecidas" className="mb-3 px-1 text-xl font-bold md:mb-5 md:px-0 md:text-2xl">Parecidas</h2>
      {items
        ? <Masonry items={items} label="Parecidas" priority={false} onEndReached={ready ? () => void query.fetchNextPage() : undefined} />
        : query.isError
          ? <MoreError error={query.error} onRetry={() => void query.refetch()} />
          : <MasonrySkeleton />}
      <MoreStatus
        loading={query.isFetchingNextPage}
        error={query.isFetchNextPageError && query.error}
        onRetry={() => void query.fetchNextPage()}
      />
    </section>
  )
}
