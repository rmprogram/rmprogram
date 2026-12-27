import { brand } from '@vizora/shared'

const memory = new Map<string, string>()
const full = (key: string) => `${brand.appId}.${key}`

/** localStorage con respaldo en memoria: en modo privado puede estar bloqueado. */
export const storage = {
  get(key: string): string | null {
    try { return localStorage.getItem(full(key)) } catch { return memory.get(key) ?? null }
  },
  set(key: string, value: string): void {
    try { localStorage.setItem(full(key), value) } catch { memory.set(key, value) }
  },
  remove(key: string): void {
    memory.delete(key)
    try { localStorage.removeItem(full(key)) } catch { /* sin almacenamiento */ }
  },
}
