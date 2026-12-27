import { api } from './api.ts'
import { isOffline } from './http.ts'

const VISIBLE_MS = 1000
const FLUSH_MS = 4000
const MAX_BATCH = 100
const MAX_QUEUE = 500

type Send = (ids: string[], keepalive: boolean) => Promise<void>

/** Junta las imágenes vistas y las envía en grupos. */
export function createImpressions(send: Send) {
  const waiting = new Map<string, ReturnType<typeof setTimeout>>()
  const counted = new Set<string>()
  let queue: string[] = []
  let timer: ReturnType<typeof setTimeout> | undefined

  function leave(id: string) {
    clearTimeout(waiting.get(id))
    waiting.delete(id)
  }

  async function flush(keepalive = false): Promise<void> {
    clearTimeout(timer)
    timer = undefined
    const ids = queue
    queue = []
    for (let i = 0; i < ids.length; i += MAX_BATCH) {
      const batch = ids.slice(i, i + MAX_BATCH)
      await send(batch, keepalive).catch((error: unknown) => {
        // Sin red esperan al siguiente envío. Si el servidor las rechazó, repetirlas daría lo mismo.
        if (isOffline(error)) queue = [...queue, ...batch].slice(-MAX_QUEUE)
      })
    }
  }

  return {
    /** La tarjeta ya muestra al menos la mitad. */
    enter(id: string) {
      if (counted.has(id) || waiting.has(id)) return
      waiting.set(id, setTimeout(() => {
        waiting.delete(id)
        counted.add(id)
        queue.push(id)
        timer ??= setTimeout(() => void flush(), FLUSH_MS)
      }, VISIBLE_MS))
    },
    leave,
    flush,
    /** La página se cierra o pasa a segundo plano. */
    leaving(): Promise<void> {
      for (const id of [...waiting.keys()]) leave(id)
      return queue.length ? flush(true) : Promise.resolve()
    },
  }
}

export const impressions = createImpressions((ids, keepalive) => api.impressions(ids, keepalive))

let observer: IntersectionObserver | undefined

/** Observa una tarjeta. Devuelve la función que deja de hacerlo. */
export function observeTile(element: HTMLElement): () => void {
  observer ??= new IntersectionObserver((entries) => {
    for (const { target, intersectionRatio } of entries) {
      const id = (target as HTMLElement).dataset.image!
      if (intersectionRatio >= 0.5) impressions.enter(id)
      else impressions.leave(id)
    }
  }, { threshold: 0.5 })
  observer.observe(element)
  return () => {
    observer?.unobserve(element)
    impressions.leave(element.dataset.image!)
  }
}

/** En el celular `pagehide` no siempre llega; `visibilitychange` sí. */
export function sendImpressionsOnLeave(): void {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void impressions.leaving()
  })
  window.addEventListener('pagehide', () => void impressions.leaving())
}
