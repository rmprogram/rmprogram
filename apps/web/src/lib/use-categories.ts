import { useQuery } from '@tanstack/react-query'
import { api } from './api.ts'
import { keys } from './query.ts'

export const useCategories = () => useQuery({
  queryKey: keys.categories, queryFn: api.categories, select: (data) => data.items, staleTime: 10 * 60_000,
})
