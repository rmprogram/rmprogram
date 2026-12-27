import { randomUUID } from 'node:crypto'
import { drawFake } from './fake-art.ts'
import { fakeIdeas } from './fake-ideas.ts'
import { normalizeText } from './text.ts'
import type { AiProvider, BatchItem, BatchResult } from './types.ts'

const DIMENSIONS = 1536
/** Palabras que el generador de mentira rechaza, para probar el filtro. */
const BLOCKED = /\b(desnud\w*|sangre|arma|armas|prohibido)\b/
const EMPTY = new Set(['de', 'la', 'el', 'los', 'las', 'un', 'una', 'con', 'en', 'y', 'a', 'para', 'del', 'al'])

function hash(word: string): number {
  let h = 5381
  for (const ch of word) h = (Math.imul(h, 33) ^ ch.codePointAt(0)!) >>> 0
  return h
}

/** Vector por palabras: dos textos se parecen si comparten palabras. */
export function fakeVector(text: string): number[] {
  const v = new Array<number>(DIMENSIONS).fill(0)
  const words = normalizeText(text).split(' ').filter((w) => w && !EMPTY.has(w)).map((w) => (w.length > 4 ? w.replace(/(es|s)$/, '') : w))
  for (const word of words.length ? words : ['vacio']) {
    const h = hash(word)
    for (let i = 0; i < 4; i++) v[(h + i * 397) % DIMENSIONS]! += (h >> i) & 1 ? 1 : -1
  }
  const length = Math.hypot(...v) || 1
  return v.map((x) => x / length)
}

export type FakeOptions = { nowUsd?: number; batchUsd?: number }

/** Sustituto de OpenAI para desarrollar y probar sin gastar. */
export function createFakeAi(options: FakeOptions = {}): AiProvider {
  const { nowUsd = 0.0247, batchUsd = 0.0124 } = options
  const batches = new Map<string, BatchItem[]>()
  const sent = new Map<string, string>()
  return {
    name: 'fake',
    async writeIdeas(input) { return { ideas: fakeIdeas(input), costUsd: 0 } },
    async moderate({ text }) {
      return text && BLOCKED.test(normalizeText(text)) ? { allowed: false, reason: 'contenido no permitido' } : { allowed: true }
    },
    async generate({ prompt, shape }) {
      return { image: await drawFake(prompt, shape), mime: 'image/png', costUsd: nowUsd, model: 'muestra' }
    },
    async submitBatch(items, key) {
      const batchId = `muestra-${randomUUID()}`
      batches.set(batchId, items)
      sent.set(key, batchId)
      return { batchId }
    },
    async findBatch(key) {
      const batchId = sent.get(key)
      return batchId ? { batchId } : null
    },
    async readBatch(batchId) {
      const items = batches.get(batchId)
      if (!items) return { status: 'failed', results: [] }
      const results: BatchResult[] = []
      for (const { customId, prompt, shape } of items) {
        results.push({ customId, ok: true, image: await drawFake(prompt, shape), mime: 'image/png', costUsd: batchUsd, model: 'muestra' })
      }
      return { status: 'done', results }
    },
    async embed(texts) { return { vectors: texts.map(fakeVector), costUsd: 0 } },
    estimateImageUsd: (mode) => (mode === 'now' ? nowUsd : batchUsd),
    estimateTextUsd: () => 0,
    estimateEmbeddingUsd: () => 0,
  }
}
