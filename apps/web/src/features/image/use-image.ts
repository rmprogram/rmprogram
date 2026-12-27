import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { useEffect, useMemo } from 'react'
import { useLocation, useNavigationType } from 'react-router'
import { api } from '../../lib/api.ts'
import { keys } from '../../lib/query.ts'
import { uniqueItems } from '../../lib/unique-items.ts'

export const useImage = (id: string) => useQuery({
  queryKey: keys.image(id),
  queryFn: ({ signal }) => api.image(id, { signal }),
  staleTime: 5 * 60_000,
})

export function useSimilar(id: string) {
  const query = useInfiniteQuery({
    queryKey: keys.similar(id),
    queryFn: ({ pageParam, signal }) => api.similar(id, pageParam, { signal }),
    initialPageParam: 0,
    getNextPageParam: (last) => last.nextOffset ?? undefined,
    staleTime: 10 * 60_000,
  })
  const items = useMemo(() => query.data && uniqueItems(query.data.pages), [query.data])
  return { query, items }
}

/** Entradas del historial ya contadas: volver atrás no es abrir otra vez. */
const counted = new Set<string>()

export function useOpenEvent(id: string, exists: boolean): void {
  const { key } = useLocation()
  const type = useNavigationType()
  useEffect(() => {
    const visit = `${key}:${id}`
    if (!exists || counted.has(visit)) return
    counted.add(visit)
    // La primera página de la visita también llega como POP, pero su clave es "default".
    if (type === 'POP' && key !== 'default') return
    void api.event('open', id).catch(() => {})
  }, [id, exists, key, type])
}
