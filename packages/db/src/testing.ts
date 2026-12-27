import { randomBytes } from 'node:crypto'
import pg from 'pg'
import { createDb, type Db } from './client.ts'
import { databaseUrl, loadRootEnv } from './env.ts'
import { migrateDb } from './migrate.ts'

loadRootEnv()
const prefix = process.env.TEST_DB_PREFIX ?? 'vizora_test'
const template = `${prefix}_template`

function urlFor(database: string): string {
  const url = new URL(databaseUrl())
  url.pathname = `/${database}`
  return url.toString()
}

async function admin(run: (client: pg.Client) => Promise<unknown>): Promise<void> {
  const client = new pg.Client({ connectionString: urlFor('postgres') })
  await client.connect()
  try { await run(client) } finally { await client.end() }
}

/** Deja lista una base migrada que cada archivo de pruebas copia. */
export async function prepareTemplate(): Promise<void> {
  await dropTestDatabases()
  await admin((c) => c.query(`create database ${template}`))
  const db = createDb(urlFor(template), { max: 1 })
  try { await migrateDb(db) } finally { await db.$client.end() }
}

export async function dropTestDatabases(): Promise<void> {
  await admin(async (c) => {
    const { rows } = await c.query('select datname from pg_database where starts_with(datname, $1)', [`${prefix}_`])
    for (const { datname } of rows) await c.query(`drop database if exists "${datname}" with (force)`)
  })
}

/** Base limpia, con las categorías creadas. Una por archivo de pruebas. */
export async function createTestDb(): Promise<{ db: Db; url: string; close(): Promise<void> }> {
  const name = `${prefix}_${randomBytes(6).toString('hex')}`
  await admin((c) => c.query(`create database ${name} template ${template}`))
  const url = urlFor(name)
  const db = createDb(url)
  return {
    db,
    url,
    async close() {
      await db.$client.end()
      await admin((c) => c.query(`drop database if exists ${name} with (force)`))
    },
  }
}
