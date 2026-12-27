import type { InfiniteData } from '@tanstack/react-query'
import type { Favorites, ImageCard, Me } from '@vizora/shared'
import { toast, toastError } from '../../components/toast-store.ts'
import { api } from '../../lib/api.ts'
import { RequestError } from '../../lib/http.ts'
import { keys, queryClient } from '../../lib/query.ts'
import { authPrompt } from '../account/auth-prompt.ts'
import { isSaved, markSaved } from './saved-store.ts'

/** Un segundo toque dentro de este tiempo es un doble toque, no un cambio de idea. */
const DOUBLE_TAP_MS = 600
const lastTap = new Map<string, number>()
const sending = new Set<string>()

function promptAccount(image: ImageCard) {
  authPrompt.set({ mode: 'registro', title: 'Crea tu cuenta para guardarla', image })
}

export async function saveImage(card: ImageCard, saved: boolean): Promise<void> {
  markSaved(card.id, saved)
  sending.add(card.id)
  try {
    const result = await api.setFavorite(card.id, saved)
    markSaved(card.id, result.saved)
    // Una lista pedida antes de guardar llegaría sin este cambio: se descarta y se pide otra vez.
    const loading = queryClient.isFetching({ queryKey: keys.favorites }) > 0
    if (loading) await queryClient.cancelQueries({ queryKey: keys.favorites })
    if (result.saved) prependFavorite({ ...card, saved: true })
    void queryClient.invalidateQueries({ queryKey: keys.favorites, refetchType: loading ? 'active' : 'none' })
    toast(result.saved ? 'Guardada en Favoritos' : 'Quitada de Favoritos')
  } catch (error) {
    markSaved(card.id, !saved)
    if (error instanceof RequestError && error.status === 401) promptAccount({ ...card, saved: false })
    else toastError(error, { label: 'Reintentar', run: () => void saveImage(card, saved) })
  } finally {
    sending.delete(card.id)
  }
}

/** Deja la recién guardada arriba si Favoritos ya estaba cargado, para que no salte al abrirlo. */
function prependFavorite(card: ImageCard) {
  queryClient.setQueryData<InfiniteData<Favorites>>(keys.favorites, (data) => {
    const [head, ...rest] = data?.pages ?? []
    if (!data || !head || data.pages.some((page) => page.items.some((item) => item.id === card.id))) return data
    return { ...data, pages: [{ ...head, items: [card, ...head.items] }, ...rest] }
  })
}

/** Toque en Guardar: cambia al instante y se corrige si el servidor dice otra cosa. */
export async function toggleSaved(card: ImageCard): Promise<void> {
  if (!queryClient.getQueryData<Me>(keys.me)?.user) return promptAccount(card)
  const now = Date.now()
  if (sending.has(card.id) || now - (lastTap.get(card.id) ?? 0) < DOUBLE_TAP_MS) return
  lastTap.set(card.id, now)
  await saveImage(card, !isSaved(card))
}
