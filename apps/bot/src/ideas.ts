import { embeddingText, realBrand, type AiProvider, type Idea } from '@vizora/ai'
import { schema, type Db } from '@vizora/db'
import { and, cosineDistance, desc, eq, gt, inArray } from 'drizzle-orm'
import type { Topic } from './topics.ts'
import type { Wallet } from './wallet.ts'

/**
 * Parecido a partir del cual una idea se considera repetida. Medido con las primeras 250 imágenes:
 * desde 0,80 casi todos los pares son la misma idea con otro nombre ("Broches de pluma" y "Broches delicados", 0,81).
 */
const MAX_SIMILARITY = 0.8
/** Con un tema pedido todas hablan de lo mismo: seis de "cheesecake de fresa" llegan a 0,83 siendo distintas. */
const MAX_SIMILARITY_ON_TOPIC = 0.87
/** Títulos queridos que se le muestran al que escribe. */
const LIKED = 8
/** Veces que se vuelven a pedir ideas para reemplazar las descartadas. */
const ROUNDS = 4
/** Ideas por llamada, para que la respuesta no sea enorme. */
const PER_CALL = 10

export type Planned = { categoryId: string; idea: Idea; embedding: number[] }
export type IdeasResult = { ideas: Planned[]; rejected: number; limited: boolean; error?: string }

const dot = (a: number[], b: number[]) => a.reduce((sum, x, i) => sum + x * b[i]!, 0)

async function tooSimilar(db: Db, embedding: number[], accepted: Planned[], limit: number): Promise<boolean> {
  if (accepted.some((a) => dot(a.embedding, embedding) > limit)) return true
  const { images, generationItems: items } = schema
  const [image] = await db.select({ distance: cosineDistance(images.embedding, embedding) })
    .from(images).orderBy(cosineDistance(images.embedding, embedding)).limit(1)
  const [open] = await db.select({ distance: cosineDistance(items.embedding, embedding) })
    .from(items).where(inArray(items.status, ['pending', 'submitted']))
    .orderBy(cosineDistance(items.embedding, embedding)).limit(1)
  return [image, open].some((row) => row && 1 - Number(row.distance) > limit)
}

async function existingTitles(db: Db, categoryId: string): Promise<string[]> {
  const rows = await db.select({ title: schema.images.title }).from(schema.images)
    .where(and(eq(schema.images.categoryId, categoryId))).orderBy(desc(schema.images.createdAt)).limit(500)
  return rows.map((r) => r.title).reverse()
}

/** Lo que más se guarda, descarga y comparte. La popularidad baja sola con los días. */
async function likedTitles(db: Db, categoryId: string): Promise<string[]> {
  const { images } = schema
  const rows = await db.select({ title: images.title }).from(images)
    .where(and(eq(images.categoryId, categoryId), eq(images.status, 'published'), gt(images.popularity, 0)))
    .orderBy(desc(images.popularity)).limit(LIKED)
  return rows.map((r) => r.title)
}

/** Escribe ideas permitidas y distintas para los temas pedidos. No guarda nada. */
export async function writeIdeas(
  deps: { db: Db; ai: AiProvider; signal?: AbortSignal; log?: (message: string) => void },
  wallet: Wallet,
  topics: Topic[],
): Promise<IdeasResult> {
  const { db, ai } = deps
  const result: IdeasResult = { ideas: [], rejected: 0, limited: false }
  const names = new Map((await db.select().from(schema.categories)).map((c) => [c.id, c.name]))

  const groups = new Map<string, Topic & { count: number }>()
  for (const t of topics) {
    const key = `${t.categoryId}|${t.topic ?? ''}`
    groups.set(key, { ...t, count: (groups.get(key)?.count ?? 0) + 1 })
  }

  for (const group of groups.values()) {
    const category = { id: group.categoryId, name: names.get(group.categoryId) ?? group.categoryId }
    // Un tema no permitido que venga de las búsquedas no llega a escribirse.
    const topic = group.topic && (await ai.moderate({ text: group.topic })).allowed ? group.topic : undefined
    const [existing, liked] = await Promise.all([existingTitles(db, category.id), likedTitles(db, category.id)])
    let made = existing.length
    const avoid = [
      ...existing,
      ...result.ideas.filter((i) => i.categoryId === category.id).map((i) => i.idea.title),
    ]
    let got = 0
    for (let round = 0; round < ROUNDS && got < group.count && !deps.signal?.aborted; round++) {
      try {
        const count = Math.min(group.count - got, PER_CALL)
        const written = await wallet.paid('text', ai.estimateTextUsd(count), () => ai.writeIdeas({ category, count, topic, avoid, made, liked }))
        if (!written) return { ...result, limited: true }
        // También cuentan las descartadas: el siguiente intento parte de otro tema.
        made += count

        const allowed: Idea[] = []
        for (const idea of written.ideas.slice(0, count)) {
          avoid.push(idea.title)
          const text = [idea.prompt, idea.title, idea.description, idea.alt, idea.tags.join(', ')].join('\n')
          if (!realBrand(text) && (await ai.moderate({ text })).allowed) allowed.push(idea)
          else result.rejected++
        }
        if (!allowed.length) continue

        const texts = allowed.map((idea) => embeddingText({ ...idea, category: category.name }))
        const embedded = await wallet.paid('embedding', ai.estimateEmbeddingUsd(texts), () => ai.embed(texts))
        if (!embedded) return { ...result, limited: true }

        for (const [i, idea] of allowed.entries()) {
          const embedding = embedded.vectors[i]!
          if (await tooSimilar(db, embedding, result.ideas, topic ? MAX_SIMILARITY_ON_TOPIC : MAX_SIMILARITY)) continue
          result.ideas.push({ categoryId: category.id, idea, embedding })
          got++
        }
      } catch (error) {
        result.error = (error as Error).message
        deps.log?.(`No se pudieron escribir ideas: ${result.error}`)
      }
    }
  }
  return result
}
