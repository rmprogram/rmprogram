import { schema } from '@vizora/db'
import { createTestDb } from '@vizora/db/testing'
import { eq } from 'drizzle-orm'
import { execFile } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { afterAll, beforeAll, expect, test } from 'vitest'
import { insertUser } from '../testing.ts'

const root = fileURLToPath(new URL('../../../../', import.meta.url))
let t: Awaited<ReturnType<typeof createTestDb>>
beforeAll(async () => { t = await createTestDb() })
afterAll(() => t.close())

const run = (...args: string[]) => promisify(execFile)('pnpm', ['--silent', 'owner:grant', ...args], {
  cwd: root, env: { ...process.env, DATABASE_URL: t.url },
})

test('da el rol de dueño a una cuenta que existe', async () => {
  const user = await insertUser(t.db)
  const { stdout } = await run(user.email.toUpperCase())
  expect(stdout).toContain(user.email)
  const [row] = await t.db.select().from(schema.user).where(eq(schema.user.id, user.id))
  expect(row!.role).toBe('owner')
})

test('avisa si la cuenta no existe o falta el correo', async () => {
  await expect(run('nadie@prueba.test')).rejects.toMatchObject({ stderr: expect.stringContaining('No hay ninguna cuenta') })
  await expect(run()).rejects.toMatchObject({ stderr: expect.stringContaining('pnpm owner:grant') })
})
