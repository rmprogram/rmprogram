import type { ImageCard } from '@vizora/shared'
import { createStore } from '../../lib/store.ts'

export type AuthMode = 'registro' | 'entrar'
export type AuthPrompt = {
  mode: AuthMode
  title: string
  /** Imagen que la persona quiso guardar. Se guarda sola al terminar. */
  image?: ImageCard
  /** Lo que quedó pendiente, por ejemplo guardar una imagen. */
  then?: () => void
}

/** Ventana de cuenta que se abre encima de lo que la persona estaba mirando. */
export const authPrompt = createStore<AuthPrompt | null>(null)
