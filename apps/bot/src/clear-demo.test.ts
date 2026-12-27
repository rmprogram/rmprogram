import { schema } from '@vizora/db'
import { afterAll, expect, test } from 'vitest'
import { clearDemo } from './clear-demo.ts'
import { createJob, runJob } from './pipeline.ts'
import { seedDemo } from './seed-demo.ts'
import { createTestBot } from './testing.ts'

const t = await createTestBot()
afterAll(() => t.close())

test('borra las imágenes de muestra con sus archivos y deja las del bot', async () => {
  await t.reset()
  await seedDemo(t.deps, 3)
  await runJob(t.deps, await createJob(t.db, { kind: 'load', requested: 2, query: 'unas' }))
  const files = await t.db.select().from(schema.imageFiles)
  expect(await clearDemo(t.deps)).toBe(3)
  const left = await t.db.select().from(schema.images)
  expect(left).toHaveLength(2)
  expect(left.every((i) => !i.isDemo)).toBe(true)
  const kept = new Set((await t.db.select().from(schema.imageFiles)).map((f) => f.key))
  for (const { key } of files) expect(await t.storage.get(key) !== null).toBe(kept.has(key))
  expect(await clearDemo(t.deps)).toBe(0)
})
