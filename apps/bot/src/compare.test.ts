import { getSpend } from '@vizora/db'
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { afterAll, expect, test } from 'vitest'
import { runCompare } from './compare.ts'
import { createTestBot } from './testing.ts'

const t = await createTestBot()
afterAll(() => t.close())

test('guarda imágenes y tabla sin pasar el tope', async () => {
  const out = join(t.dir, 'compare')
  await runCompare(t.deps, { maxUsd: 0.06, outDir: out })
  const files = await readdir(out)
  expect(files.filter((f) => f.endsWith('.png'))).toHaveLength(2)
  const table = await readFile(join(out, 'tabla.md'), 'utf8')
  for (const column of ['Modelo', 'Calidad', 'Tamaño', 'Tokens', 'Costo', 'Segundos']) expect(table).toContain(column)
  expect((await getSpend(t.db)).monthUsd).toBeCloseTo(2 * 0.0247, 6)
})
