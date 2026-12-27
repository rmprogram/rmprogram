import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, extname, resolve, sep } from 'node:path'

export interface Storage {
  put(key: string, data: Buffer, mime: string): Promise<void>
  get(key: string): Promise<{ data: Buffer; mime: string } | null>
  url(key: string): string
  delete(key: string): Promise<void>
}

const MIME: Record<string, string> = { '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg' }

/** Guarda en una carpeta. `baseUrl` es la dirección desde la que se sirven los archivos. */
export function createLocalStorage(root: string, baseUrl = '/files'): Storage {
  const base = resolve(root)
  const pathOf = (key: string): string | null => {
    const path = resolve(base, key)
    return path.startsWith(base + sep) ? path : null
  }
  return {
    async put(key, data) {
      const path = pathOf(key)
      if (!path) throw new Error('Ruta de archivo no válida')
      await mkdir(dirname(path), { recursive: true })
      await writeFile(path, data)
    },
    async get(key) {
      const path = pathOf(key)
      const mime = MIME[extname(key)]
      if (!path || !mime) return null
      try {
        return { data: await readFile(path), mime }
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null
        throw error
      }
    },
    url: (key) => `${baseUrl}/${key}`,
    async delete(key) {
      const path = pathOf(key)
      if (path) await rm(path, { force: true })
    },
  }
}
