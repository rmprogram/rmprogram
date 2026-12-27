import { createStore } from '../lib/store.ts'

export type ToastAction = { label: string; run: () => void }
export type ToastMessage = { id: number; message: string; tone: 'info' | 'error'; action?: ToastAction }

export const toastStore = createStore<ToastMessage | null>(null)

let last = 0

/** Muestra un aviso breve. Uno nuevo reemplaza al anterior. */
export function toast(message: string, options: { tone?: ToastMessage['tone']; action?: ToastAction } = {}): void {
  toastStore.set({ id: ++last, message, tone: options.tone ?? 'info', action: options.action })
}

export const toastError = (error: unknown, action?: ToastAction) =>
  toast(error instanceof Error ? error.message : 'Algo falló. Inténtalo otra vez.', { tone: 'error', action })
