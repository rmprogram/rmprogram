import type { ImageCard, Me } from '@vizora/shared'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

const card: ImageCard = {
  id: 'a', title: 'Uno', alt: 'Uno', width: 1, height: 1, color: '#fff', src: { w320: '', w640: '', w1080: '' }, saved: false,
}
const user = { id: 'u', name: 'Ana', email: 'ana@prueba.test', role: 'user' as const }

const setFavorite = vi.hoisted(() => vi.fn<(id: string, saved: boolean) => Promise<{ saved: boolean }>>())
vi.mock('../../lib/api.ts', () => ({ api: { setFavorite } }))

let save: typeof import('./save.ts')
let store: typeof import('./saved-store.ts')
let query: typeof import('../../lib/query.ts')
let prompt: typeof import('../account/auth-prompt.ts')
let toasts: typeof import('../../components/toast-store.ts')

beforeEach(async () => {
  vi.resetModules()
  setFavorite.mockReset()
  save = await import('./save.ts')
  query = await import('../../lib/query.ts')
  prompt = await import('../account/auth-prompt.ts')
  toasts = await import('../../components/toast-store.ts')
  query.queryClient.setQueryData<Me>(query.keys.me, { viewerId: 'v', user, topics: [] })
  store = await import('./saved-store.ts')
})
afterEach(() => query.queryClient.clear())

const shown = () => store.isSaved(card)

test('cambia al instante, antes de que responda el servidor', async () => {
  let finish!: (v: { saved: boolean }) => void
  setFavorite.mockReturnValue(new Promise((resolve) => { finish = resolve }))
  const done = save.toggleSaved(card)
  expect(shown()).toBe(true)
  finish({ saved: true })
  await done
  expect(shown()).toBe(true)
})

test('si falla, el botón vuelve a la verdad y avisa', async () => {
  setFavorite.mockRejectedValue(new Error('Sin conexión.'))
  await save.toggleSaved(card)
  expect(shown()).toBe(false)
  expect(toasts.toastStore.get()?.message).toBe('Sin conexión.')
})

test('un doble toque guarda una sola vez y queda guardada', async () => {
  setFavorite.mockResolvedValue({ saved: true })
  await Promise.all([save.toggleSaved(card), save.toggleSaved(card)])
  await save.toggleSaved(card)
  expect(setFavorite).toHaveBeenCalledExactlyOnceWith('a', true)
  expect(shown()).toBe(true)
})

test('sin cuenta abre el registro y recuerda la imagen', async () => {
  query.queryClient.setQueryData<Me>(query.keys.me, { viewerId: 'v', user: null, topics: [] })
  await save.toggleSaved(card)
  expect(setFavorite).not.toHaveBeenCalled()
  expect(shown()).toBe(false)
  expect(prompt.authPrompt.get()).toMatchObject({ mode: 'registro', image: { id: 'a' } })
})

test('mientras el servidor no responde, otro toque no manda un pedido contrario', async () => {
  let finish!: (v: { saved: boolean }) => void
  setFavorite.mockReturnValue(new Promise((resolve) => { finish = resolve }))
  vi.useFakeTimers()
  const done = save.toggleSaved(card)
  vi.advanceTimersByTime(3000)
  await save.toggleSaved(card)
  vi.useRealTimers()
  finish({ saved: true })
  await done
  expect(setFavorite).toHaveBeenCalledTimes(1)
  expect(shown()).toBe(true)
})

test('entrar a Favoritos justo después de guardar no deja fuera la imagen', async () => {
  const { InfiniteQueryObserver } = await import('@tanstack/react-query')
  let answer!: () => void
  let stored: ImageCard[] = []
  const queryFn = vi.fn(async () => {
    // La primera lista se leyó antes de que el servidor guardara y llega después.
    const items = [...stored]
    if (queryFn.mock.calls.length === 1) await new Promise<void>((resolve) => { answer = resolve })
    return { items, nextCursor: null }
  })
  setFavorite.mockImplementation(async () => { stored = [card]; return { saved: true } })
  const page = new InfiniteQueryObserver(query.queryClient, {
    queryKey: query.keys.favorites, queryFn, initialPageParam: null, getNextPageParam: () => undefined,
  })
  const leave = page.subscribe(() => {})
  await save.toggleSaved(card)
  answer()
  await vi.waitFor(() => expect(page.getCurrentResult().data?.pages[0]!.items.map((i) => i.id)).toEqual(['a']))
  leave()
})
