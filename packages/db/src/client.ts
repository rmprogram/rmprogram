import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres'
import pg from 'pg'
import * as schema from './schema.ts'

export type Db = NodePgDatabase<typeof schema> & { $client: pg.Pool }
/** Acepta la conexión normal o una transacción abierta. */
export type DbOrTx = Db | Parameters<Parameters<Db['transaction']>[0]>[0]

export function createDb(url: string, options: { max?: number } = {}): Db {
  const pool = new pg.Pool({ connectionString: url, max: options.max ?? 10 })
  // Una conexión inactiva que se corta no debe tumbar el proceso.
  pool.on('error', (error) => console.error('PostgreSQL:', error.message))
  return drizzle(pool, { schema }) as Db
}
