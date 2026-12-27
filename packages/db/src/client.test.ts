import { afterAll, expect, test } from 'vitest'
import { connectionOptions } from './client.ts'
import { createTestDb } from './testing.ts'

const t = await createTestDb()
afterAll(() => t.close())

test('en esta máquina no cifra; fuera, siempre y con certificado comprobado', () => {
  expect(connectionOptions('postgres://a:b@localhost:5432/x').ssl).toBe(false)
  const remote = connectionOptions('postgres://a:b@db.ejemplo.test:5432/x?sslmode=no-verify&application_name=v', 'linea1\\nlinea2')
  expect(remote.ssl).toEqual({ ca: 'linea1\nlinea2' })
  expect(remote.connectionString).toBe('postgres://a:b@db.ejemplo.test:5432/x?application_name=v')
  expect(connectionOptions('postgres://a:b@db.ejemplo.test/x').ssl).toEqual({})
  expect(connectionOptions('postgres://a:b@db/x?sslmode=disable').ssl).toBe(false)
})

test('avisa si la dirección es la del modo de Supabase que no sirve', () => {
  expect(() => connectionOptions('postgres://a:b@pooler.ejemplo.test:6543/x')).toThrow('Session pooler')
})

test('ninguna tabla queda abierta a la API pública de Supabase', async () => {
  const { rows } = await t.db.$client.query<{ relname: string; relrowsecurity: boolean }>(
    `select relname, relrowsecurity from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'`)
  expect(rows.length).toBeGreaterThanOrEqual(18)
  expect(rows.filter((r) => !r.relrowsecurity)).toEqual([])
  const policies = await t.db.$client.query('select 1 from pg_policies')
  expect(policies.rowCount).toBe(0)
})

test('una contraseña con signos sueltos se explica sin mostrarla', () => {
  for (const url of ['postgres://u:cla#ve/secreta@host:5432/postgres', 'postgres://u:12#secreta@host:5432/postgres', 'postgres://u:cla?secreta@host/postgres']) {
    let error: unknown
    try { connectionOptions(url) } catch (e) { error = e }
    expect(error).toBeInstanceOf(Error)
    expect((error as Error).message).toContain('codificad')
    expect(JSON.stringify(error, Object.getOwnPropertyNames(error))).not.toContain('secreta')
  }
})
