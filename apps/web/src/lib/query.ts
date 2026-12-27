import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query'
import { RequestError } from './http.ts'

let sessionLost = () => {}
/** Qué hacer cuando el servidor ya no reconoce la sesión: venció o se cerró en otra pestaña. */
export const onSessionLost = (run: () => void) => { sessionLost = run }
const onError = (error: unknown) => {
  if (error instanceof RequestError && error.status === 401 && error.code === 'sin-cuenta') sessionLost()
}

export const queryClient = new QueryClient({
  queryCache: new QueryCache({ onError }),
  mutationCache: new MutationCache({ onError }),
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
  /** Todo lo de Favoritos empieza por aquí, para refrescarlo junto. */
  favorites: ['favoritos'] as const,
  boards: ['favoritos', 'tableros'] as const,
}
