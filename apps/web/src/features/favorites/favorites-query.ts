import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query'
import { api, type FavoritesFilter } from '../../lib/api.ts'
import { keys } from '../../lib/query.ts'

export const favoritesQuery = (filter: FavoritesFilter = {}) => infiniteQueryOptions({
  queryKey: filter.categoria || filter.q ? [...keys.favorites, filter] : keys.favorites,
  queryFn: ({ pageParam, signal }) => api.favorites({ ...filter, cursor: pageParam }, { signal }),
  initialPageParam: null as string | null,
  getNextPageParam: (last) => last.nextCursor ?? undefined,
})

export const boardsQuery = queryOptions({
  queryKey: keys.boards,
  queryFn: ({ signal }) => api.boards({ signal }),
  select: (data) => data.items,
})
