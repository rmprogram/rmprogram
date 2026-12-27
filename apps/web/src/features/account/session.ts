import { useQuery } from '@tanstack/react-query'
import type { ImageCard, Me } from '@vizora/shared'
import { toast, toastError } from '../../components/toast-store.ts'
import { api } from '../../lib/api.ts'
import { forgetIdentity } from '../../lib/http.ts'
import { keys, onSessionLost, queryClient } from '../../lib/query.ts'
import { favoritesQuery } from '../favorites/favorites-query.ts'
import { forgetSaved, markSaved } from '../favorites/saved-store.ts'
import { shownMemory } from '../home/shown.ts'
import { pendingCreation } from '../search/pending-creation.ts'

/** Quién está usando la página: visitante, cuenta y temas. */
export const useMe = () => useQuery({ queryKey: keys.me, queryFn: api.me, staleTime: Infinity, gcTime: Infinity })

/** Al abrir con sesión, la renueva para que no venza mientras se use. */
export function renewSessionOnce(): void {
  void queryClient.ensureQueryData({ queryKey: keys.me, queryFn: api.me })
    .then((me) => (me.user ? api.renewSession() : undefined))
    .catch(() => {})
}

/**
 * Después de entrar o registrarse. Desde la ventana conserva lo que la persona estaba mirando;
 * desde la página de entrada, `freshFeed` prepara un inicio con los gustos de la cuenta.
 */
export async function afterSignIn({ image, freshFeed = false }: { image?: ImageCard; freshFeed?: boolean }): Promise<void> {
  // La cuenta ya existe: un tropiezo de red aquí no debe parecer un registro fallido.
  // Esta primera petición con sesión une lo que miró como visitante con su cuenta.
  const me = await api.refreshMe().catch(() => api.refreshMe())
  queryClient.removeQueries({ queryKey: keys.favorites })
  if (freshFeed) queryClient.removeQueries({ queryKey: ['inicio'] })
  queryClient.setQueryData(keys.me, me)
  if (image) {
    await api.setFavorite(image.id, true)
      .then(() => { markSaved(image.id, true); toast('Guardada en Favoritos') })
      .catch((error: unknown) => toastError(error))
  }
  void markKnownFavorites()
  for (const list of ['imagen', 'buscar', 'parecidas']) void queryClient.invalidateQueries({ queryKey: [list] })
}

/** El inicio ya cargado no se vuelve a pedir: solo se marcan las que esta cuenta tenía guardadas. */
async function markKnownFavorites(): Promise<void> {
  const data = await queryClient.fetchInfiniteQuery(favoritesQuery()).catch(() => undefined)
  for (const item of data?.pages[0]?.items ?? []) markSaved(item.id, true)
}

/** Después de salir o borrar la cuenta: no queda nada de ella en pantalla ni en memoria. */
export async function afterSignOut(): Promise<void> {
  forgetIdentity()
  forgetSaved()
  shownMemory.forget()
  pendingCreation.clear()
  const me = await api.refreshMe()
  // Se conservan estas dos porque la barra las está usando; una se reemplaza y la otra es igual para todos.
  queryClient.removeQueries({ predicate: ({ queryKey: [name] }) => name !== keys.me[0] && name !== keys.categories[0] })
  queryClient.setQueryData(keys.me, me)
}

/** Si la sesión venció o se cerró en otra pestaña, la página pasa a modo visitante en vez de dar errores. */
export function watchSession(): void {
  let leaving = false
  onSessionLost(() => {
    if (leaving || !queryClient.getQueryData<Me>(keys.me)?.user) return
    leaving = true
    void afterSignOut()
      .then(() => toast('Tu sesión se cerró. Entra otra vez para ver lo tuyo.'))
      .catch(() => {})
      .finally(() => { leaving = false })
  })
}
