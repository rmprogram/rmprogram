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
  | { customId: string; ok: false; error: string }

export interface AiProvider {
  readonly name: 'fake' | 'openai'
  /** Escribe ideas nuevas. `avoid` son títulos que ya existen. */
  writeIdeas(input: {
    category: { id: string; name: string }
    count: number
    topic?: string
    avoid: string[]
  }): Promise<{ ideas: Idea[]; costUsd: number }>
  moderate(input: { text?: string; image?: Buffer }): Promise<{ allowed: boolean; reason?: string }>
  generate(input: { prompt: string; shape: Shape }): Promise<GeneratedImage>
  submitBatch(items: BatchItem[]): Promise<{ batchId: string }>
  readBatch(batchId: string): Promise<{ status: 'running' | 'done' | 'failed'; results: BatchResult[] }>
  /** Vectores de 1536 números, normalizados, en el mismo orden de entrada. */
  embed(texts: string[]): Promise<{ vectors: number[][]; costUsd: number }>
  /** Costo estimado de una imagen, para apartar saldo antes de pedirla. */
  estimateImageUsd(mode: 'now' | 'batch'): number
}
