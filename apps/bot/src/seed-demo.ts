import { createFakeAi, embeddingText } from '@vizora/ai'
import { schema, type Db } from '@vizora/db'
import { ingestImage, type Storage } from '@vizora/media'
import { asc, eq } from 'drizzle-orm'

/** Llena la galería con imágenes de muestra, sin costo ni registro de gasto. */
export async function seedDemo(deps: { db: Db; storage: Storage }, count: number): Promise<number> {
  const ai = createFakeAi()
  const { categories, images } = schema
  const active = await deps.db.select().from(categories).where(eq(categories.active, true)).orderBy(asc(categories.position))
  const perCategory = Math.ceil(count / active.length)
  let made = 0
  for (const category of active) {
    const existing = await deps.db.select({ title: images.title }).from(images).where(eq(images.categoryId, category.id))
    const { ideas } = await ai.writeIdeas({ category, count: Math.min(perCategory, count - made), avoid: existing.map((e) => e.title) })
    await Promise.all(ideas.map(async (idea, i) => {
      const [{ image, model }, { vectors }] = await Promise.all([
        ai.generate(idea), ai.embed([embeddingText({ ...idea, category: category.name })]),
      ])
      // Fechas repartidas en el último mes, para que haya recientes y antiguas.
      const createdAt = new Date(Date.now() - ((made + i * 7) % 30) * 86_400_000)
      await ingestImage(deps, { buffer: image, idea, categoryId: category.id, embedding: vectors[0]!, model, costUsd: 0, isDemo: true, createdAt })
    }))
    made += ideas.length
    if (made >= count) break
  }
  return made
}
