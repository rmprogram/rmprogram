import { Images } from '../../components/icons.ts'
import { useEffect } from 'react'
import { Button } from '../../components/Button.tsx'
import { cx } from '../../components/cx.ts'
import { ErrorNotice, Notice } from '../../components/ListState.tsx'
import { Masonry, MasonrySkeleton } from '../../components/Masonry.tsx'
import { MoreStatus } from '../../components/MoreStatus.tsx'
import { PullToRefresh } from './PullToRefresh.tsx'
import { renewStore } from './renew.ts'
import { useFeed } from './use-feed.ts'

/** Columnas sin fin del inicio o de una categoría. */
export function FeedView({ category, enabled }: { category?: string; enabled?: boolean }) {
  const { query, items, renew, renewing } = useFeed(category, enabled)

  useEffect(() => {
    renewStore.set({ run: renew, busy: renewing })
  }, [renew, renewing])
  useEffect(() => () => renewStore.set(null), [])

  if (query.isError && !items) return <ErrorNotice error={query.error} onRetry={() => void query.refetch()} />
  if (!items) return <MasonrySkeleton />
  if (!items.length) {
    return (
      <Notice icon={Images} title="Todavía no hay imágenes aquí" text="Vuelve en un rato. Se agregan nuevas todos los días.">
        <Button variant="ink" busy={renewing} onClick={() => renew()}>Volver a mirar</Button>
      </Notice>
    )
  }

  const ready = query.hasNextPage && !query.isFetching && !query.isFetchNextPageError
  return (
    <>
      <PullToRefresh busy={renewing} onRefresh={renew} />
      <div aria-busy={renewing} className={cx('transition-opacity duration-200', renewing && 'opacity-50')}>
        <Masonry items={items} onEndReached={ready ? () => void query.fetchNextPage() : undefined} />
      </div>
      <MoreStatus loading={query.isFetchingNextPage} error={query.isFetchNextPageError && query.error} onRetry={() => void query.fetchNextPage()}>
        {!query.hasNextPage && (
          <>
            <p className="text-suave">Ya viste todo lo nuevo por ahora.</p>
            <Button busy={renewing} onClick={() => renew()}>Volver a empezar</Button>
          </>
        )}
      </MoreStatus>
    </>
  )
}
