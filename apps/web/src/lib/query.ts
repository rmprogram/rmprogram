import { QueryClient } from '@tanstack/react-query'
import { RequestError } from './http.ts'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Sin conexión debe fallar y ofrecer "Reintentar", no quedar esperando.
      networkMode: 'always',
      refetchOnWindowFocus: false,
      staleTime: 60_000,
      gcTime: 30 * 60_000,
      // Un segundo intento solo si la falla puede ser pasajera.
      retry: (count, error) => count < 1 && !(error instanceof RequestError && error.status > 0 && error.status !== 503),
      retryDelay: 600,
    },
    mutations: { networkMode: 'always' },
  },
})

export const keys = {
  me: ['yo'] as const,
  categories: ['categorias'] as const,
  feed: (category?: string) => ['inicio', category ?? null] as const,
  image: (id: string) => ['imagen', id] as const,
  similar: (id: string) => ['parecidas', id] as const,
  search: (q: string) => ['buscar', q] as const,
  suggestions: (q: string) => ['sugerencias', q] as const,
  creation: (q: string) => ['creacion', q] as const,
  favorites: ['favoritos'] as const,
}
