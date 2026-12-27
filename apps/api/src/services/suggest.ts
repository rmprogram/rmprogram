import { normalizeText } from '@vizora/ai'
import type { Db } from '@vizora/db'
import { sql } from 'drizzle-orm'
import { cleanQuery } from './search.ts'

const MAX_SUGGESTIONS = 8

/**
 * Categorías, etiquetas y títulos que tienen una palabra que empieza así.
 * Nunca se sugiere lo que escribieron otras personas.
 */
export async function suggest(db: Db, q: string): Promise<string[]> {
  // Solo quedan letras, números y espacios, así que no hay comodines de LIKE.
  const prefix = normalizeText(cleanQuery(q))
  if (!prefix) return []
  const { rows } = await db.execute<{ term: string }>(sql`
    with visible as (
      select i.title, i.tags, i.popularity from images i
      join categories c on c.id = i.category_id
      where i.status = 'published' and c.active
    ), terms (term, kind, weight) as (
      select name, 0, -position::float8 from categories where active
      union all
      select lower(tag), 1, count(*)::float8 from visible, unnest(tags) as tag group by lower(tag)
      union all
      select title, 2, popularity from visible
    ), matches as (
      select distinct on (vizora_unaccent(term)) term, kind, weight from terms
      where ' ' || regexp_replace(vizora_unaccent(term), '[^[:alnum:]]+', ' ', 'g') like ${`% ${prefix}%`}
      order by vizora_unaccent(term), kind, weight desc
    )
    select term from matches order by kind, weight desc, term limit ${MAX_SUGGESTIONS}
  `)
  return rows.map((r) => r.term)
}
