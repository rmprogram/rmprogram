import { useMutation, useQuery } from '@tanstack/react-query'
import type { Creation, CreationStatus } from '@vizora/shared'
import { api } from '../../lib/api.ts'
import { RequestError } from '../../lib/http.ts'
import { keys, queryClient } from '../../lib/query.ts'
import { authPrompt } from '../account/auth-prompt.ts'
import { useMe } from '../account/session.ts'
import { pendingCreation } from './pending-creation.ts'

const POLL_MS = 2000
export const inProgress = (status?: CreationStatus) => status === 'pending' || status === 'running'

/** Pide crear imágenes de una búsqueda y sigue su avance. Al volver a la misma búsqueda, continúa donde iba. */
export function useCreation(q: string) {
  const { data: me } = useMe()
  const queryKey = keys.creation(q)
  const current = useQuery<Creation | null>({
    queryKey,
    queryFn: async ({ signal }) => {
      const id = queryClient.getQueryData<Creation | null>(queryKey)?.id ?? pendingCreation.of(q)
      if (!id) return null
      const creation = await api.creation(id, { signal }).catch((error: unknown) => {
        if (error instanceof RequestError && error.status === 404) return null
        throw error
      })
      if (!inProgress(creation?.status)) pendingCreation.clear()
      return creation
    },
    // Solo consulta mientras hay algo en marcha, también si se pidió antes de recargar.
    enabled: (query) => inProgress(query.state.data?.status)
      || (query.state.data === undefined && Boolean(me?.user) && pendingCreation.of(q) !== undefined),
    refetchInterval: (query) => (inProgress(query.state.data?.status) ? POLL_MS : false),
    staleTime: Infinity,
    retry: 3,
  })
  const request = useMutation({
    mutationFn: () => api.create(q),
    onSuccess: ({ id, status }) => {
      if (inProgress(status)) pendingCreation.keep(q, id)
      queryClient.setQueryData<Creation>(queryKey, { id, status, items: [], message: null })
    },
    onError: (error) => {
      if (error instanceof RequestError && error.status === 401) askForAccount()
    },
  })

  function askForAccount() {
    authPrompt.set({ mode: 'registro', title: 'Crea tu cuenta para pedir imágenes', then: () => request.mutate() })
  }

  return {
    creation: current.data ?? null,
    /** Falla al pedir o al consultar el avance. */
    error: request.error ?? (current.isError ? current.error : null),
    requesting: request.isPending,
    create: () => (me?.user ? request.mutate() : askForAccount()),
    retryProgress: () => void current.refetch(),
    lostTrack: current.isError,
  }
}
