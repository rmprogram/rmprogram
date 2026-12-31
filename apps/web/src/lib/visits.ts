import { api } from './api.ts'

const BEAT_MS = 10 * 60 * 1000
const visibleNow = () => document.visibilityState !== 'hidden'

/** Avisa cada tanto que alguien sigue aquí. El servidor junta los avisos seguidos en una sola visita. */
export function createVisits(send: () => Promise<void>, visible = visibleNow) {
  let last = -Infinity
  async function here(): Promise<void> {
    if (!visible() || Date.now() - last < BEAT_MS / 2) return
    last = Date.now()
    // Contar visitas nunca debe molestar a quien mira.
    await send().catch(() => { last = -Infinity })
  }
  return { here, start: () => { void here(); setInterval(() => void here(), BEAT_MS) } }
}

export function watchVisits(): void {
  const visits = createVisits(() => api.visit())
  visits.start()
  document.addEventListener('visibilitychange', () => void visits.here())
}
