import { createFakeAi, embeddingText, SHAPE_SIZE, type AiProvider } from '@vizora/ai'
import { newId, schema, type Db } from '@vizora/db'
import { createTestDb } from '@vizora/db/testing'
import { createLocalStorage } from '@vizora/media'
import { VIEWER_HEADER, type SessionUser } from '@vizora/shared'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createApp } from './app.ts'
import { readEnv } from './env.ts'
import { createLimits } from './services/limiter.ts'

type NewImage = Partial<typeof schema.images.$inferInsert> & { title: string; categoryId: string }

/** Inserta imágenes sin dibujarlas. Rápido para probar listas y búsquedas. */
export async function insertImages(db: Db, list: NewImage[]): Promise<string[]> {
  const ai = createFakeAi()
  const rows = await Promise.all(list.map(async (item) => {
    const base = { description: '', tags: [] as string[], ...item }
    const embedding = item.embedding ?? (await ai.embed([embeddingText({ ...base, category: item.categoryId })])).vectors[0]!
    return {
      id: newId(), alt: item.title, prompt: item.title, shape: 'portrait' as const, ...SHAPE_SIZE.portrait,
      color: '#cccccc', model: 'prueba', ...base, embedding,
    }
  }))
  for (let i = 0; i < rows.length; i += 250) {
    const part = rows.slice(i, i + 250)
    await db.insert(schema.images).values(part)
    await db.insert(schema.imageFiles).values(part.flatMap(({ id }) => (['w320', 'w640', 'w1080'] as const).map((variant) => ({
      imageId: id, variant, key: `${variant}/${id}.webp`, mime: 'image/webp', width: 1, height: 1, bytes: 1,
    }))))
  }
  return rows.map((r) => r.id)
}

export async function insertUser(db: Db, role: 'user' | 'owner' = 'user'): Promise<SessionUser> {
  const id = newId()
  const user = { id, name: 'Persona de prueba', email: `${id.toLowerCase()}@prueba.test`, role }
  await db.insert(schema.user).values(user)
  return user
}

/** API completa sobre una base limpia. `as(user)` simula una sesión. */
export async function createTestApp(options: { ai?: AiProvider; env?: Record<string, string> } = {}) {
  const { db, close } = await createTestDb()
  const dir = await mkdtemp(join(tmpdir(), 'vizora-api-'))
  const base = { db, storage: createLocalStorage(dir), ai: options.ai ?? createFakeAi(), env: readEnv(options.env ?? {}), limits: createLimits() }

  function client(user?: SessionUser) {
    const app = createApp(user ? { ...base, getUser: async () => user } : base)
    let viewerId: string | undefined
    const send = async (method: string, path: string, json?: unknown, headers: Record<string, string> = {}) => {
      const response = await app.request(`/api${path}`, {
        method,
        headers: {
          ...(viewerId && { [VIEWER_HEADER]: viewerId }),
          ...(json !== undefined && { 'content-type': 'application/json' }),
          ...headers,
        },
        ...(json !== undefined && { body: JSON.stringify(json) }),
      })
      viewerId = response.headers.get(VIEWER_HEADER) ?? viewerId
      return response
    }
    return {
      app,
      send,
      viewerId: () => viewerId,
      get: (path: string, headers?: Record<string, string>) => send('GET', path, undefined, headers),
      post: (path: string, json: unknown = {}, headers?: Record<string, string>) => send('POST', path, json, headers),
      put: (path: string, json: unknown = {}) => send('PUT', path, json),
      patch: (path: string, json: unknown = {}) => send('PATCH', path, json),
      delete: (path: string) => send('DELETE', path),
    }
  }

  return {
    ...base,
    /** Visitante nuevo sin cuenta. */
    visitor: () => client(),
    as: (user: SessionUser) => client(user),
    async close() { await close(); await rm(dir, { recursive: true, force: true }) },
  }
}
