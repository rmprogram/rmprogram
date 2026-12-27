import { createStore } from '../../lib/store.ts'

/** El inicio o la categoría en pantalla deja aquí cómo renovarse, para el botón de la barra y el toque en Inicio. */
export const renewStore = createStore<{ run: () => void; busy: boolean } | null>(null)
