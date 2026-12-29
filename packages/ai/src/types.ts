import { z } from 'zod'

export const shapeSchema = z.enum(['portrait', 'square', 'landscape'])
export type Shape = z.infer<typeof shapeSchema>

export const SHAPE_SIZE: Record<Shape, { width: number; height: number }> = {
  portrait: { width: 1024, height: 1536 },
  square: { width: 1024, height: 1024 },
  landscape: { width: 1536, height: 1024 },
}

export const ideaSchema = z.object({
  /** Descripción completa para crear la imagen. No se muestra a la gente. */
  prompt: z.string(),
  title: z.string(),
  description: z.string(),
  alt: z.string(),
  tags: z.array(z.string()),
  shape: shapeSchema,
})
export type Idea = z.infer<typeof ideaSchema>

export type GeneratedImage = { image: Buffer; mime: string; costUsd: number; model: string }
export type BatchItem = { customId: string; prompt: string; shape: Shape }
export type BatchResult =
  | ({ customId: string; ok: true } & GeneratedImage)
  /** `costUsd` solo si se cobró aunque no haya imagen. `blocked`: la frenó el filtro. */
  | { customId: string; ok: false; error: string; costUsd?: number; blocked?: boolean }

/** Falla de un proveedor, con lo que hace falta saber para cuadrar el gasto. */
export class AiError extends Error {
  /** Dólares cobrados a pesar del error. 'unknown' si no se puede saber. */
  readonly charge: number | 'unknown'
  /** La frenó el filtro de contenido: repetirla no sirve. */
  readonly blocked: boolean
  constructor(message: string, options: { charge?: number | 'unknown'; blocked?: boolean } = {}) {
    super(message)
    this.name = 'AiError'
    this.charge = options.charge ?? 0
    this.blocked = options.blocked ?? false
  }
}

export interface AiProvider {
  readonly name: 'fake' | 'openai'
  /** Escribe ideas nuevas. `avoid` son títulos que ya existen. */
  writeIdeas(input: {
    category: { id: string; name: string }
    count: number
    topic?: string
    avoid: string[]
    /** Imágenes que ya tiene la categoría: marca por dónde va la guía. */
    made?: number
    /** Títulos de lo que más se guarda y descarga en la categoría, para aprender el gusto. */
    liked?: string[]
  }): Promise<{ ideas: Idea[]; costUsd: number }>
  moderate(input: { text?: string; image?: Buffer }): Promise<{ allowed: boolean; reason?: string }>
  generate(input: { prompt: string; shape: Shape }): Promise<GeneratedImage>
  /** `key` marca el envío, para encontrarlo si la respuesta no llega. */
  submitBatch(items: BatchItem[], key: string): Promise<{ batchId: string }>
  /** Busca entre los lotes recientes el que lleva esa marca. */
  findBatch(key: string): Promise<{ batchId: string } | null>
  readBatch(batchId: string): Promise<{ status: 'running' | 'done' | 'failed'; results: BatchResult[] }>
  /** Vectores de 1536 números, normalizados, en el mismo orden de entrada. */
  embed(texts: string[]): Promise<{ vectors: number[][]; costUsd: number }>
  /** Costo estimado de una imagen, para apartar saldo antes de pedirla. */
  estimateImageUsd(mode: 'now' | 'batch'): number
  /** Máximo que puede costar escribir `count` ideas. */
  estimateTextUsd(count: number): number
  estimateEmbeddingUsd(texts: string[]): number
}

/** Una combinación para comparar modelos, calidades y tamaños. */
export type ImageVariant = { model: string; quality: string; size: string }

export interface ImageLab {
  estimateVariantUsd(variant: ImageVariant): number
  generateVariant(input: ImageVariant & { prompt: string }): Promise<GeneratedImage & { tokens?: number }>
}
