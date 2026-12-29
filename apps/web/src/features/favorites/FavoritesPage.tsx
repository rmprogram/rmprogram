import { useInfiniteQuery } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { buttonClass } from '../../components/Button.tsx'
import { ArrowLeft, Heart, Search, X } from '../../components/icons.ts'
import { ErrorNotice, Notice } from '../../components/ListState.tsx'
import { Masonry, MasonrySkeleton } from '../../components/Masonry.tsx'
import { MoreStatus } from '../../components/MoreStatus.tsx'
import { tabClass } from '../../components/tab.ts'
import type { FavoritesFilter } from '../../lib/api.ts'
import { MAX_QUERY_LENGTH } from '../../lib/limits.ts'
import { uniqueItems } from '../../lib/unique-items.ts'
import { useCategories } from '../../lib/use-categories.ts'
import { useDebounced } from '../../lib/use-debounced.ts'
import { usePage } from '../../lib/use-page.ts'
import { useMe } from '../account/session.ts'
import { searchFieldClass } from '../search/SearchBox.tsx'
import { Boards } from './Boards.tsx'
import { favoritesQuery } from './favorites-query.ts'

const frame = 'px-2 pt-[max(0.625rem,env(safe-area-inset-top))] md:px-4 md:pt-4'
const BOARDS = '/favoritos?ver=tableros'

export function FavoritesPage() {
  const [params] = useSearchParams()
  const me = useMe()
  const board = params.get('tema')
  if (me.data?.user) {
    return board ? <Board key={board} id={board} /> : <Mine boards={params.get('ver') === 'tableros'} initial={me.data.user.name.charAt(0)} />
  }
  return <Closed />
}

/** Sin cuenta, o mientras se sabe si la hay. */
function Closed() {
  usePage('Favoritos')
  const me = useMe()
  return (
    <div className={frame}>
      <h1 tabIndex={-1} className="mb-4 px-1 pt-2.5 text-2xl font-bold md:mb-5 md:pt-0 md:text-3xl">Favoritos</h1>
      {me.isError && <ErrorNotice error={me.error} onRetry={() => void me.refetch()} />}
      {me.isPending && <MasonrySkeleton />}
      {me.data && (
        <Notice icon={Heart} title="Aquí verás lo que guardes" text="Crea una cuenta y guarda las imágenes que te gusten. Las tendrás en la web y en la app.">
          <Link to="/registro?volver=/favoritos" className={buttonClass('primary')}>Crear cuenta</Link>
          <Link to="/entrar?volver=/favoritos" className={buttonClass('soft')}>Entrar</Link>
        </Notice>
      )}
    </div>
  )
}

function Mine({ boards, initial }: { boards: boolean; initial: string }) {
  usePage('Favoritos')
  const [text, setText] = useState('')
  const q = useDebounced(text.trim(), 250)
  return (
    <div className={frame}>
      <h1 tabIndex={-1} className="sr-only px-1 text-3xl font-bold md:not-sr-only md:mb-2">Favoritos</h1>
      <div className="grid grid-cols-[2.75rem_1fr_2.75rem] items-center px-1 md:block md:px-0">
        <Link to="/cuenta" aria-label="Tu cuenta" className="grid size-11 place-items-center rounded-full md:hidden">
          <span aria-hidden className="grid size-10 place-items-center rounded-full bg-acento-suave font-semibold uppercase">{initial}</span>
        </Link>
        <nav aria-label="Ver favoritos" className="flex justify-center gap-1 md:-ml-1.5 md:justify-start">
          {([['Imágenes', '/favoritos', !boards], ['Tableros', BOARDS, boards]] as const).map(([label, to, active]) => (
            <Link key={to} to={to} replace state={{ keepFocus: true }} aria-current={active ? 'page' : undefined} className={tabClass(active)}>
              {label}
            </Link>
          ))}
        </nav>
      </div>
      <div className="relative mt-2 mb-4 max-w-2xl px-1 md:px-0">
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-5 size-5 -translate-y-1/2 text-suave md:left-4" />
        <input
          aria-label="Buscar en tus favoritos"
          placeholder="Buscar en tus favoritos"
          value={text}
          onChange={(event) => setText(event.target.value)}
          maxLength={MAX_QUERY_LENGTH}
          enterKeyHint="search"
          autoComplete="off"
          className={searchFieldClass}
        />
        {text && (
          <button
            type="button"
            aria-label="Borrar"
            onClick={() => setText('')}
            className="absolute inset-y-0 right-1.5 my-auto grid size-11 place-items-center rounded-full text-suave hover:text-texto"
          >
            <X aria-hidden className="size-5" />
          </button>
        )}
      </div>
      {q ? <Saved key={q} filter={{ q }} /> : boards ? <Boards /> : <Saved />}
    </div>
  )
}

/** Un tablero abierto: lo guardado de un tema. */
function Board({ id }: { id: string }) {
  const { data: categories } = useCategories()
  const name = categories?.find((category) => category.id === id)?.name
  usePage(name ?? 'Tablero')
  return (
    <div className={frame}>
      <div className="mb-4 flex items-center gap-1">
        <Link to={BOARDS} aria-label="Volver a Tableros" title="Volver a Tableros" className={buttonClass('ghost', 'icon')}>
          <ArrowLeft aria-hidden className="size-6" />
        </Link>
        <h1 tabIndex={-1} className="min-w-0 truncate text-2xl font-bold md:text-3xl">{name ?? 'Tablero'}</h1>
      </div>
      <Saved filter={{ categoria: id }} />
    </div>
  )
}

function Saved({ filter }: { filter?: FavoritesFilter }) {
  const query = useInfiniteQuery(favoritesQuery(filter))
  const items = useMemo(() => query.data && uniqueItems(query.data.pages), [query.data])

  if (query.isError && !items) return <ErrorNotice error={query.error} onRetry={() => void query.refetch()} />
  if (!items) return <MasonrySkeleton />
  if (!items.length) {
    return filter?.q
      ? <Notice icon={Search} title="No guardaste nada parecido" text={`Prueba con otra palabra que no sea "${filter.q}".`} />
      : <NothingSaved />
  }
  const ready = query.hasNextPage && !query.isFetching && !query.isFetchNextPageError
  return (
    <>
      <Masonry items={items} label="Tus favoritos" ads={false} onEndReached={ready ? () => void query.fetchNextPage() : undefined} />
      <MoreStatus
        loading={query.isFetchingNextPage}
        error={query.isFetchNextPageError && query.error}
        onRetry={() => void query.fetchNextPage()}
      />
    </>
  )
}

export function NothingSaved() {
  return (
    <Notice icon={Heart} title="Todavía no guardas nada" text="Guarda una imagen que te guste y aparecerá aquí.">
      <Link to="/" className={buttonClass('primary')}>Buscar imágenes para guardar</Link>
    </Notice>
  )
}
