import { createFakeAi, type AiProvider, type Idea } from '@vizora/ai'
import { schema } from '@vizora/db'
import { createTestDb } from '@vizora/db/testing'
import { createLocalStorage } from '@vizora/media'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { BotDeps } from './pipeline.ts'

/** Bot completo sobre una base limpia, con el generador de mentira. */
export async function createTestBot(ai: AiProvider = createFakeAi()) {
  const t = await createTestDb()
  const dir = await mkdtemp(join(tmpdir(), 'vizora-bot-'))
  const deps: BotDeps = { db: t.db, storage: createLocalStorage(dir), ai, waitForBatch: true, pollMs: 1 }
  return {
    ...deps,
    deps,
    dir,
    async reset() {
      for (const table of [schema.generationItems, schema.spend, schema.generationJobs, schema.imageFiles, schema.images, schema.searches, schema.settings]) {
        await t.db.delete(table)
      }
    },
    async close() { await t.close(); await rm(dir, { recursive: true, force: true }) },
  }
}

export const idea = (title: string, extra: Partial<Idea> = {}): Idea => ({
  title, prompt: title, description: title, alt: title, tags: title.toLowerCase().split(' '), shape: 'square', ...extra,
})
