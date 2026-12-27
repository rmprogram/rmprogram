import type { ImageCard } from '@vizora/shared'
import { useSyncExternalStore } from 'react'

/**
 * Lo guardado o quitado en esta visita. Manda sobre lo que traiga cada lista:
 * así el corazón es igual en todas partes y una respuesta que venía en camino no lo deshace.
 */
const changes = new Map<string, boolean>()
const listeners = new Set<() => void>()
const notify = () => { for (const listener of listeners) listener() }

type Card = Pick<ImageCard, 'id' | 'saved'>

export const isSaved = ({ id, saved }: Card) => changes.get(id) ?? saved

export function markSaved(id: string, saved: boolean): void {
  changes.set(id, saved)
  notify()
}

/** Al salir de una cuenta, sus marcas no valen para nadie más. */
export function forgetSaved(): void {
  changes.clear()
  notify()
}

export function useSaved(card: Card): boolean {
  return useSyncExternalStore(
    (listener) => { listeners.add(listener); return () => { listeners.delete(listener) } },
    () => isSaved(card),
  )
}
