import type { Idea } from '@vizora/ai'
import { newId, schema, type Db } from '@vizora/db'
import sharp from 'sharp'
import type { Storage } from './storage.ts'

const WIDTHS = [320, 640, 1080] as const
const EXTENSION: Record<string, string> = { png: 'png', webp: 'webp', jpeg: 'jpg' }

export type IngestInput = {
  buffer: Buffer
  idea: Idea
  categoryId: string
  embedding: number[]
  model: string
  costUsd: number
  isDemo?: boolean
  /** Publicada si no se indica. */
  status?: 'review' | 'published'
  createdAt?: Date
}

const hex = (c: { r: number; g: number; b: number }) =>
  `#${[c.r, c.g, c.b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`

/** Guarda el original, sus copias livianas y los datos de la imagen. */
export async function ingestImage(deps: { db: Db; storage: Storage }, input: IngestInput): Promise<{ id: string }> {
  const id = newId()
  const source = sharp(input.buffer)
  const [{ width, height, format }, { dominant }] = await Promise.all([source.metadata(), source.stats()])
  const extension = EXTENSION[format ?? '']
  if (!width || !height || !extension) throw new Error('El archivo creado no es una imagen válida')

  const original = {
    variant: 'original' as const, key: `original/${id}.${extension}`, mime: `image/${format}`,
    width, height, data: input.buffer,
  }
  const copies = await Promise.all(WIDTHS.map(async (w) => {
    const { data, info } = await sharp(input.buffer)
      .resize({ width: w, withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer({ resolveWithObject: true })
    return { variant: `w${w}` as const, key: `w${w}/${id}.webp`, mime: 'image/webp', width: info.width, height: info.height, data }
  }))
  const files = [original, ...copies]

  try {
    await Promise.all(files.map((f) => deps.storage.put(f.key, f.data, f.mime)))
    const { idea } = input
    await deps.db.transaction(async (tx) => {
      await tx.insert(schema.images).values({
        id, categoryId: input.categoryId, title: idea.title, description: idea.description, alt: idea.alt,
        prompt: idea.prompt, tags: idea.tags, shape: idea.shape, width, height, color: hex(dominant),
        embedding: input.embedding, model: input.model, costUsd: input.costUsd,
        isDemo: input.isDemo ?? false, status: input.status ?? 'published', ...(input.createdAt && { createdAt: input.createdAt }),
      })
      await tx.insert(schema.imageFiles).values(files.map(({ data, ...f }) => ({ ...f, imageId: id, bytes: data.length })))
    })
  } catch (error) {
    await Promise.allSettled(files.map((f) => deps.storage.delete(f.key)))
    throw error
  }
  return { id }
}
