import { useInfiniteQuery, useMutation } from '@tanstack/react-query'
import type { Feed } from '@vizora/shared'
import { useMemo } from 'react'
import { toastError } from '../../components/toast-store.ts'
import { api } from '../../lib/api.ts'
import { keys, queryClient } from '../../lib/query.ts'
import { createFeedLoader, type FeedLoader } from './feed-pages.ts'
import { shownMemory } from './shown.ts'

const loaders = new Map<string, FeedLoader>()

function loaderFor(category: string | undefined, fresh = false): FeedLoader {
  const name = category ?? ''
  const known = fresh ? undefined : loaders.get(name)
  if (known) return known
  const loader = createFeedLoader((ask) => api.feed({ category, ...ask }), shownMemory)
  loaders.set(name, loader)
  return loader
}

/** Imágenes del inicio o de una categoría. Se conservan al volver; solo cambian al renovar o recargar. */
export function useFeed(category?: string, enabled = true) {
  const queryKey = keys.feed(category)
  const query = useInfiniteQuery({
    queryKey,
    enabled,
    initialPageParam: 0,
    queryFn: ({ pageParam }) => loaderFor(category, pageParam === 0).next(),
    getNextPageParam: (last: Feed, pages) => (last.items.length ? pages.length : undefined),
    staleTime: Infinity,
    gcTime: Infinity,
  })
  const renew = useMutation({
    mutationFn: async () => {
      // Una página que venía en camino pisaría las nuevas.
      await queryClient.cancelQueries({ queryKey })
      return loaderFor(category).renew()
    },
    onSuccess: (page) => {
      queryClient.setQueryData(queryKey, { pages: [page], pageParams: [0] })
      window.scrollTo(0, 0)
    },
    onError: (error) => toastError(error, { label: 'Reintentar', run: () => renew.mutate() }),
  })
  const items = useMemo(() => query.data?.pages.flatMap((page) => page.items), [query.data])
  return { query, items, renew: renew.mutate, renewing: renew.isPending }
}
