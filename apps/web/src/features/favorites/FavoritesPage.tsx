import { useInfiniteQuery } from '@tanstack/react-query'
import { Heart } from 'lucide-react'
import { useMemo } from 'react'
import { Link } from 'react-router'
import { buttonClass } from '../../components/Button.tsx'
import { ErrorNotice, Notice } from '../../components/ListState.tsx'
import { Masonry, MasonrySkeleton } from '../../components/Masonry.tsx'
import { MoreStatus } from '../../components/MoreStatus.tsx'
import { uniqueItems } from '../../lib/unique-items.ts'
import { usePage } from '../../lib/use-page.ts'
import { useMe } from '../account/session.ts'
import { favoritesQuery } from './favorites-query.ts'

export function FavoritesPage() {
  usePage('Favoritos')
  const me = useMe()
  return (
    <div className="px-2 pt-[max(1.25rem,env(safe-area-inset-top))] md:px-6 md:pt-4">
      <h1 tabIndex={-1} className="mb-4 px-1 text-2xl font-bold md:mb-5 md:px-0 md:text-3xl">Favoritos</h1>
      {me.isError && <ErrorNotice error={me.error} onRetry={() => void me.refetch()} />}
      {me.isPending && <MasonrySkeleton />}
      {me.data && (me.data.user ? <SavedImages /> : <Invite />)}
    </div>
  )
}

function Invite() {
  return (
    <Notice icon={Heart} title="Aquí verás lo que guardes" text="Crea una cuenta y guarda las imágenes que te gusten. Las tendrás en la web y en la app.">
      <Link to="/registro?volver=/favoritos" className={buttonClass('primary')}>Crear cuenta</Link>
      <Link to="/entrar?volver=/favoritos" className={buttonClass('soft')}>Entrar</Link>
    </Notice>
  )
}

function SavedImages() {
  const query = useInfiniteQuery(favoritesQuery)
  const items = useMemo(() => query.data && uniqueItems(query.data.pages), [query.data])

  if (query.isError && !items) return <ErrorNotice error={query.error} onRetry={() => void query.refetch()} />
  if (!items) return <MasonrySkeleton />
  if (!items.length) {
    return (
      <Notice icon={Heart} title="Todavía no guardas nada" text="Toca el corazón de una imagen y aparecerá aquí.">
        <Link to="/" className={buttonClass('primary')}>Buscar imágenes para guardar</Link>
      </Notice>
    )
  }
  const ready = query.hasNextPage && !query.isFetching && !query.isFetchNextPageError
  return (
    <>
      <Masonry items={items} label="Tus favoritos" onEndReached={ready ? () => void query.fetchNextPage() : undefined} />
      <MoreStatus
        loading={query.isFetchingNextPage}
        error={query.isFetchNextPageError && query.error}
        onRetry={() => void query.fetchNextPage()}
      />
    </>
  )
}
