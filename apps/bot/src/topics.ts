import { schema, type Db } from '@vizora/db'
import { FEED_PAGE_SIZE } from '@vizora/shared'
import { and, asc, desc, eq, gt, inArray, sql } from 'drizzle-orm'

export type Topic = { categoryId: string; topic?: string }

/** Parte de lo que se crea que sale de la demanda. */
const DEMAND_SHARE = 0.6
/** Veces que puede repetirse un mismo pedido en una tanda. */
const PER_DEMAND = 2
const RECENT_DAYS = 14
/** Con menos resultados que estos, una búsqueda señala algo que falta. */
const FEW_RESULTS = 12
/** Pedidos distintos que cuentan de una misma persona, para que nadie decida solo lo que se crea. */
const PER_PERSON = 3
/** Categorías queridas entre las que se reparte la mitad de lo que no es demanda. */
const LIKED_CATEGORIES = 6

/** Categorías activas, primero las que tienen menos imágenes. Cuentan las que esperan revisión. */
export async function activeCategories(db: Db) {
  const { categories, images } = schema
  return db.select({ id: categories.id, name: categories.name }).from(categories)
    .leftJoin(images, and(eq(images.categoryId, categories.id), inArray(images.status, ['review', 'published'])))
    .where(eq(categories.active, true))
    .groupBy(categories.id)
    .orderBy(sql`count(${images.id})`, asc(categories.position), asc(categories.id))
}

/**
 * Lo que se busca y casi no hay, primero lo que piden más personas.
 * La categoría sale de las imágenes que coinciden. Si no se parece a nada de la galería,
 * hace falta que lo pidan dos personas: una sola puede haber escrito cualquier cosa.
 */
async function scarceSearches(db: Db, limit: number): Promise<{ topic: string; categoryId: string | null }[]> {
  const { rows } = await db.execute<{ topic: string; categoryId: string | null }>(sql`
    with recent as (
      select normalized, viewer_id, max(results) as results, count(*) as times
      from searches
      where normalized <> '' and viewer_id is not null and created_at > now() - make_interval(days => ${RECENT_DAYS})
      group by normalized, viewer_id
    ), scarce as (
      select normalized from recent group by normalized having max(results) < ${FEW_RESULTS}
        -- Mientras el dueño no revise lo que ya se creó de esto, no se encarga más.
        and not exists (
          select 1 from images i where i.status = 'review'
            and i.search @@ plainto_tsquery('spanish', vizora_unaccent(normalized))
        )
    ), matched as (
      select s.normalized, (
        select i.category_id from images i join categories c on c.id = i.category_id
        where c.active and i.status = 'published'
          and i.search @@ plainto_tsquery('spanish', vizora_unaccent(s.normalized))
        group by i.category_id order by count(*) desc limit 1
      ) as category_id, exists (
        select 1 from images i where i.status = 'published'
          and i.search @@ websearch_to_tsquery('spanish', replace(vizora_unaccent(s.normalized), ' ', ' or '))
      ) as familiar
      from scarce s
    ), counted as (
      select r.normalized, r.viewer_id, r.times, m.category_id, m.familiar,
        count(*) over (partition by r.normalized) as people
      from recent r join matched m using (normalized)
    ), ranked as (
      select *, row_number() over (partition by viewer_id order by people desc, times desc, normalized) as place
      from counted where familiar or people > 1
    )
    select normalized as topic, min(category_id) as "categoryId"
    from ranked where place <= ${PER_PERSON}
    group by normalized
    order by max(people) desc, sum(times) desc, normalized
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
      select count(*) from images i where i.category_id = f.category_id and i.status in ('review', 'published')
        and not exists (select 1 from impressions p where p.viewer_id = f.viewer_id and p.image_id = i.id)
    ) < ${FEED_PAGE_SIZE}
    group by f.category_id order by count(*) desc, f.category_id
    limit ${limit}`)
  return rows.map((r) => r.id)
}

/** Categorías que más se guardan, descargan y comparten. La popularidad baja sola con los días. */
async function likedCategories(db: Db): Promise<string[]> {
  const { categories, images } = schema
  const score = sql`sum(${images.popularity})`
  const rows = await db.select({ id: categories.id }).from(categories)
    .innerJoin(images, and(eq(images.categoryId, categories.id), eq(images.status, 'published'), gt(images.popularity, 0)))
    .where(eq(categories.active, true))
    .groupBy(categories.id).orderBy(desc(score), asc(categories.id)).limit(LIKED_CATEGORIES)
  return rows.map((r) => r.id)
}

/** 60 % de la demanda (búsquedas y temas agotados). Del resto, la mitad a lo que más gusta y la mitad a lo que menos hay. */
export async function chooseTopics(
  db: Db, count: number,
  /** Categoría más parecida a un texto, para lo que no coincide con nada. */
  guess?: (topic: string) => Promise<string | null>,
): Promise<Topic[]> {
  const categories = await activeCategories(db)
  if (!categories.length || count <= 0) return []
  const wanted = Math.round(count * DEMAND_SHARE)
  const [searched, exhausted, liked] = await Promise.all([scarceSearches(db, wanted), exhaustedCategories(db, wanted), likedCategories(db)])
  const asked: Topic[] = []
  for (const [i, { topic, categoryId }] of searched.entries()) {
    asked.push({ topic, categoryId: categoryId ?? await guess?.(topic) ?? categories[i % categories.length]!.id })
  }
  const demand: Topic[] = [
    ...asked,
    ...exhausted.map((categoryId) => ({ categoryId })),
  ]
  const fromDemand = Array.from({ length: PER_DEMAND }, () => demand).flat().slice(0, wanted)
  const spread = Array.from({ length: count - fromDemand.length }, (_, i) => {
    if (!liked.length) return { categoryId: categories[i % categories.length]!.id }
    const turn = Math.floor(i / 2)
    return { categoryId: i % 2 ? liked[turn % liked.length]! : categories[turn % categories.length]!.id }
  })
  return [...fromDemand, ...spread]
}
