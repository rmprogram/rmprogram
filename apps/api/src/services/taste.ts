import { schema, type Db } from '@vizora/db'
import { EVENT_POINTS, HALF_LIFE_DAYS } from '@vizora/shared'
import { inArray, sql } from 'drizzle-orm'

const LIKED_IMAGES = 10
const RECENT_SEARCHES = 5
const NEIGHBOURS = 40
/** Puntos de un tema de la bienvenida: como un guardado. */
const TOPIC_POINTS = EVENT_POINTS.save
/** Puntos reales con los que un tema de la bienvenida pesa la mitad. */
const TOPIC_FADE = 20

export type Taste = {
  /** Categoría → afinidad de 0 a 1. */
  affinity: Map<string, number>
  /** Imagen de referencia → peso de 0 a 1. */
  refs: Map<string, number>
}

const decayed = (column: string, now: Date) =>
  sql.raw(`power(0.5, greatest(extract(epoch from ('${now.toISOString()}'::timestamptz - ${column})), 0) / ${HALF_LIFE_DAYS * 86_400})`)

export async function loadTaste(db: Db, viewerId: string, now: Date): Promise<Taste> {
  const [byCategory, liked, searched, viewer] = await Promise.all([
    db.execute<{ category: string; points: number }>(sql`
      select coalesce(e.category_id, i.category_id) as category, sum(e.points * ${decayed('e.created_at', now)})::float8 as points
      from events e left join images i on i.id = e.image_id
      where e.viewer_id = ${viewerId} and coalesce(e.category_id, i.category_id) is not null
      group by 1`),
    db.execute<{ id: string; points: number }>(sql`
      select image_id as id, sum(points * ${decayed('created_at', now)})::float8 as points
      from events where viewer_id = ${viewerId} and image_id is not null
      group by image_id order by max(created_at) desc limit ${LIKED_IMAGES}`),
    // No guardamos el vector de cada búsqueda: la representa la imagen que mejor coincide por palabras.
    db.execute<{ id: string; points: number }>(sql`
      select found.id, (${EVENT_POINTS.search} * ${decayed('s.last', now)})::float8 as points
      from (
        select normalized, max(created_at) as last from searches where viewer_id = ${viewerId}
        group by normalized order by last desc limit ${RECENT_SEARCHES}
      ) s
      cross join lateral (
        select id from images
        where status = 'published' and search @@ websearch_to_tsquery('pg_catalog.spanish', s.normalized)
        order by ts_rank(search, websearch_to_tsquery('pg_catalog.spanish', s.normalized)) desc, id
        limit 1
      ) found`),
    db.execute<{ topics: string[] }>(sql`select topics from viewers where id = ${viewerId}`),
  ])

  const points = new Map(byCategory.rows.map((r) => [r.category, r.points]))
  const real = [...points.values()].reduce((a, b) => a + b, 0)
  for (const topic of viewer.rows[0]?.topics ?? []) {
    points.set(topic, (points.get(topic) ?? 0) + TOPIC_POINTS * (TOPIC_FADE / (TOPIC_FADE + real)))
  }

  const refs = new Map<string, number>()
  for (const { id, points: p } of [...liked.rows, ...searched.rows]) {
    refs.set(id, Math.max(refs.get(id) ?? 0, Math.min(p, TOPIC_POINTS) / TOPIC_POINTS))
  }
  return { affinity: relative(points), refs: relative(refs) }
}

/** El mayor pasa a valer 1. */
function relative(values: Map<string, number>): Map<string, number> {
  const max = Math.max(...values.values())
  return new Map([...values].map(([key, value]) => [key, max > 0 ? value / max : 0]))
}

/** Las más parecidas a cada referencia, con el índice HNSW. Quien llama filtra las que no sirven. */
export async function neighbours(db: Db, refs: Taste['refs']): Promise<string[]> {
  if (!refs.size) return []
  const { images } = schema
  const { rows } = await db.execute<{ id: string }>(sql`
    select distinct near.id from ${images} as ref
    cross join lateral (
      select id from images order by images.embedding <=> ref.embedding limit ${NEIGHBOURS}
    ) near
    where ${inArray(sql`ref.id`, [...refs.keys()])}`)
  return rows.map((r) => r.id)
}

/** Parecido de cada candidata con lo que gustó: el mayor entre las referencias, según su peso. */
export async function similarities(db: Db, refs: Taste['refs'], ids: string[]): Promise<Map<string, number>> {
  if (!refs.size || !ids.length) return new Map()
  const weights = sql.join([...refs].map(([id, w]) => sql`(${id}::text, ${w}::float8)`), sql`, `)
  const { rows } = await db.execute<{ id: string; sim: number }>(sql`
    select c.id, greatest(max(r.weight * (1 - (c.embedding <=> ref.embedding))), 0)::float8 as sim
    from images c
    cross join (values ${weights}) as r(id, weight)
    join images ref on ref.id = r.id
    where ${inArray(sql`c.id`, ids)}
    group by c.id`)
  return new Map(rows.map((r) => [r.id, r.sim]))
}
