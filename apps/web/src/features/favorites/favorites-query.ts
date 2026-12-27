import { infiniteQueryOptions } from '@tanstack/react-query'
import { api } from '../../lib/api.ts'
import { keys } from '../../lib/query.ts'

export const favoritesQuery = infiniteQueryOptions({
  queryKey: keys.favorites,
  queryFn: ({ pageParam, signal }) => api.favorites(pageParam, { signal }),
  initialPageParam: null as string | null,
  getNextPageParam: (last) => last.nextCursor ?? undefined,
})
