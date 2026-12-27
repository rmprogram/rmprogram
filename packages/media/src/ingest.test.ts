import { createFakeAi, type Idea } from '@vizora/ai'
import { schema } from '@vizora/db'
import { createTestDb } from '@vizora/db/testing'
import { eq } from 'drizzle-orm'
import { mkdtemp, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import sharp from 'sharp'
import { afterAll, beforeAll, expect, test } from 'vitest'
import { createLocalStorage, ingestImage } from './index.ts'

let t: Awaited<ReturnType<typeof createTestDb>>
let dir: string
beforeAll(async () => { t = await createTestDb(); dir = await mkdtemp(join(tmpdir(), 'vizora-')) })
afterAll(async () => { await t.close(); await rm(dir, { recursive: true }) })

const ai = createFakeAi()
const idea: Idea = { title: 'Canción de playa', description: 'd', alt: 'a', prompt: 'playa', tags: ['mar'], shape: 'portrait' }

test('guarda el original intacto y tres copias livianas', async () => {
  const storage = createLocalStorage(dir)
  const { image: buffer } = await ai.generate(idea)
  const { vectors: [embedding] } = await ai.embed([idea.title])
  const { id } = await ingestImage({ db: t.db, storage }, { buffer, idea, categoryId: 'paisajes', embedding: embedding!, model: 'm', costUsd: 0.01 })

  const files = await t.db.select().from(schema.imageFiles).where(eq(schema.imageFiles.imageId, id))
  expect(files.map((f) => [f.variant, f.width]).sort()).toEqual([['original', 1024], ['w1080', 1024], ['w320', 320], ['w640', 640]])
  expect((await storage.get(`original/${id}.png`))!.data.equals(buffer)).toBe(true)
  expect((await sharp((await storage.get(`w640/${id}.webp`))!.data).metadata()).format).toBe('webp')
  const [row] = await t.db.select().from(schema.images).where(eq(schema.images.id, id))
  expect(row).toMatchObject({ width: 1024, height: 1536, status: 'published', costUsd: 0.01 })
  expect(row!.color).toMatch(/^#[0-9a-f]{6}$/)
  expect(row!.search).toContain('cancion')
})

test('si la base rechaza la imagen no quedan archivos sueltos', async () => {
  const other = await mkdtemp(join(tmpdir(), 'vizora-'))
  const { image: buffer } = await ai.generate(idea)
  await expect(ingestImage({ db: t.db, storage: createLocalStorage(other) }, {
    buffer, idea, categoryId: 'no-existe', embedding: new Array(1536).fill(0.1), model: 'm', costUsd: 0,
  })).rejects.toThrow()
  const left = (await readdir(other, { recursive: true })).filter((f) => f.includes('.'))
  expect(left).toEqual([])
  await rm(other, { recursive: true })
})

test('no lee archivos fuera de su carpeta', async () => {
  expect(await createLocalStorage(join(dir, 'w320')).get('../original/x.png')).toBeNull()
})
