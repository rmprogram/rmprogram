import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres'
import pg from 'pg'
import * as schema from './schema.ts'

export type Db = NodePgDatabase<typeof schema> & { $client: pg.Pool }
/** Acepta la conexión normal o una transacción abierta. */
export type DbOrTx = Db | Parameters<Parameters<Db['transaction']>[0]>[0]

const LOCAL = new Set(['', 'localhost', '127.0.0.1', '[::1]'])

/** El error original lleva la dirección entera, con la contraseña: no se deja pasar. */
function parseUrl(url: string): URL {
  try {
    const parsed = new URL(url)
    // Un signo suelto en la contraseña corta la dirección antes de la arroba.
    if (parsed.username || !url.includes('@')) return parsed
  } catch { /* Se explica abajo. */ }
  throw new Error('DATABASE_URL no se entiende. Si la contraseña lleva signos como # / ? : @, tienen que ir codificados (# es %23, / es %2F, ? es %3F).')
}

/** Fuera de esta máquina siempre va cifrado y con certificado comprobado, salvo `sslmode=disable`. */
export function connectionOptions(url: string, ca = ''): { connectionString: string; ssl: false | { ca?: string } } {
  const parsed = parseUrl(url)
  if (parsed.port === '6543') {
    throw new Error('DATABASE_URL usa el puerto 6543 de Supabase (Transaction pooler), que no sirve para el bot. Copia la de "Session pooler", con puerto 5432.')
  }
  const mode = parsed.searchParams.get('sslmode')
  // Si sigue en la dirección, `pg` ignora el certificado que le pasamos.
  parsed.searchParams.delete('sslmode')
  const plain = mode === 'disable' || (LOCAL.has(parsed.hostname) && !mode)
  // En una variable de una sola línea, los saltos llegan escritos como \\n.
  return { connectionString: parsed.href, ssl: plain ? false : ca ? { ca: ca.replaceAll('\\n', '\n') } : {} }
}

export function createDb(url: string, options: { max?: number } = {}): Db {
  const max = options.max ?? (Number(process.env.DATABASE_POOL_MAX) || 10)
  const pool = new pg.Pool({ ...connectionOptions(url, process.env.DATABASE_CA_CERT), max })
  // Una conexión inactiva que se corta no debe tumbar el proceso.
  pool.on('error', (error) => console.error('PostgreSQL:', error.message))
  return drizzle(pool, { schema }) as Db
}
