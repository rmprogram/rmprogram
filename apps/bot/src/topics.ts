import { schema, type Db } from '@vizora/db'
import { SEARCH_CREATE_THRESHOLD, FEED_PAGE_SIZE } from '@vizora/shared'
import { and, asc, eq, sql } from 'drizzle-orm'

export type Topic = { categoryId: string; topic?: string }

/** Parte de lo que se crea que sale de la demanda. */
const DEMAND_SHARE = 0.6
/** Veces que puede repetirse un mismo pedido en una tanda. */
const PER_DEMAND = 2
const RECENT_DAYS = 14

/** Categorías activas, primero las que tienen menos imágenes. */
export async function activeCategories(db: Db) {
  const { categories, images } = schema
  return db.select({ id: categories.id, name: categories.name }).from(categories)
    .leftJoin(images, and(eq(images.categoryId, categories.id), eq(images.status, 'published')))
    .where(eq(categories.active, true))
    .groupBy(categories.id)
    .orderBy(sql`count(${images.id})`, asc(categories.position), asc(categories.id))
}

/** Lo que se busca y casi no hay. La categoría sale de las imágenes que coinciden en palabras. */
async function scarceSearches(db: Db, limit: number): Promise<{ topic: string; categoryId: string | null }[]> {
  const { rows } = await db.execute<{ topic: string; categoryId: string | null }>(sql`
    select s.normalized as topic, (
      select i.category_id from images i join categories c on c.id = i.category_id
      where c.active and i.status = 'published'
        and i.search @@ plainto_tsquery('spanish', vizora_unaccent(s.normalized))
      group by i.category_id order by count(*) desc limit 1
    ) as "categoryId"
    from searches s
    where s.normalized <> '' and s.created_at > now() - make_interval(days => ${RECENT_DAYS})
    group by s.normalized
    having max(s.results) < ${SEARCH_CREATE_THRESHOLD}
    order by count(*) desc, s.normalized
    limit ${limit}`)
  return rows
}

/** Categorías que a alguien que las sigue ya casi no le quedan sin ver. */
async function exhaustedCategories(db: Db, limit: number): Promise<string[]> {
  const { rows } = await db.execute<{ id: string }>(sql`
    with followed as (
      select distinct e.viewer_id, coalesce(e.category_id, i.category_id) as category_id
      from events e left join images i on i.id = e.image_id
      where e.created_at > now() - make_interval(days => ${RECENT_DAYS})
    )
    select f.category_id as id from followed f
    join categories c on c.id = f.category_id and c.active
    where (
      select count(*) from images i where i.category_id = f.category_id and i.status = 'published'
        and not exists (select 1 from impressions p where p.viewer_id = f.viewer_id and p.image_id = i.id)
    ) < ${FEED_PAGE_SIZE}
    group by f.category_id order by count(*) desc, f.category_id
    limit ${limit}`)
  return rows.map((r) => r.id)
}

/** 60 % de la demanda (búsquedas y temas agotados) y el resto repartido entre categorías. */
export async function chooseTopics(db: Db, count: number): Promise<Topic[]> {
  const categories = await activeCategories(db)
  if (!categories.length || count <= 0) return []
  const wanted = Math.round(count * DEMAND_SHARE)
  const [searched, exhausted] = await Promise.all([scarceSearches(db, wanted), exhaustedCategories(db, wanted)])
  const demand: Topic[] = [
    ...searched.map((s, i) => ({ topic: s.topic, categoryId: s.categoryId ?? categories[i % categories.length]!.id })),
    ...exhausted.map((categoryId) => ({ categoryId })),
  ]
  const fromDemand = Array.from({ length: PER_DEMAND }, () => demand).flat().slice(0, wanted)
  const spread = Array.from({ length: count - fromDemand.length }, (_, i) => ({ categoryId: categories[i % categories.length]!.id }))
  return [...fromDemand, ...spread]
}
