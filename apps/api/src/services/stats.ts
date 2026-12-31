import type { Db } from '@vizora/db'
import { STATS_DAYS, type AdminStats, type Entries } from '@vizora/shared'
import { sql, type SQL } from 'drizzle-orm'
import type { PanelDeps } from './admin.ts'
import { panelUrl } from './preview.ts'

const TOP_SEARCHES = 10
const TOP_IMAGES = 8

async function rows<T>(db: Db, query: SQL): Promise<T[]> {
  return (await db.execute(query)).rows as T[]
}

/** Cuánta gente entra y qué hace. Todo sale de quienes tienen una visita contada, así que no hay robots ni dueño. */
export async function stats(
  { db, storage, secret }: PanelDeps, { zone: wanted, now = new Date() }: { zone: string; now?: Date },
): Promise<AdminStats> {
  // El navegador puede nombrar una zona que esta base no conoce.
  const [known] = await rows(db, sql`select 1 from pg_timezone_names where name = ${wanted}`)
  const zone = known ? wanted : 'UTC'
  const today = sql`(${now.toISOString()}::timestamptz at time zone ${zone}::text)::date`
  const from = sql`((${today} - ${STATS_DAYS - 1}::int)::timestamp at time zone ${zone}::text)`
  const counted = sql`counted as (
    select v.viewer_id, v.source, v.started_at, (v.started_at at time zone ${zone}::text)::date as day from visits v
    where not exists (select 1 from viewers w join "user" u on u.id = w.user_id where w.id = v.viewer_id and u.role = 'owner'))`
  const byPeople = sql`viewer_id in (select viewer_id from counted) and created_at >= ${from}`

  const within = (name: string, days: number) => sql`
    count(distinct viewer_id) filter (where day > ${today} - ${days}::int)::int as ${sql.identifier(`${name}_people`)},
    count(*) filter (where day > ${today} - ${days}::int)::int as ${sql.identifier(`${name}_visits`)}`

  type Totals = Record<`${'today' | 'week' | 'month' | 'all'}_${'people' | 'visits'}` | 'app', number> & { since: string | null }
  type Actions = Omit<AdminStats['actions'], 'search' | 'accounts'> & { search: number; accounts: number }
  type TopImage = { id: string; title: string; alt: string; color: string; key: string | null; total: number }
  const [[totals], days, [actions], searches, images] = await Promise.all([
    rows<Totals>(db, sql`with ${counted} select
      ${within('today', 1)}, ${within('week', 7)}, ${within('month', STATS_DAYS)},
      count(distinct viewer_id)::int as all_people, count(*)::int as all_visits,
      count(distinct viewer_id) filter (where source = 'app' and day > ${today} - ${STATS_DAYS}::int)::int as app,
      to_char(min(started_at) at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as since
      from counted`),
    rows<Entries & { day: string }>(db, sql`with ${counted}
      select to_char(d, 'YYYY-MM-DD') as day, count(distinct c.viewer_id)::int as people, count(c.viewer_id)::int as visits
      from generate_series((${today} - ${STATS_DAYS - 1}::int)::timestamp, ${today}::timestamp, interval '1 day') d
      left join counted c on c.day = d::date group by d order by d`),
    rows<Actions>(db, sql`with ${counted} select
      count(*) filter (where kind = 'open')::int as open, count(*) filter (where kind = 'save')::int as save,
      count(*) filter (where kind = 'download')::int as download, count(*) filter (where kind = 'share')::int as share,
      (select count(*)::int from searches where ${byPeople}) as search,
      (select count(*)::int from "user" u join viewers w on w.user_id = u.id
        where u.created_at >= ${from} and w.id in (select viewer_id from counted)) as accounts
      from events where ${byPeople}`),
    rows<AdminStats['searches'][number]>(db, sql`with ${counted} select
      (array_agg(query order by created_at desc))[1] as query, count(distinct viewer_id)::int as people,
      (array_agg(results order by created_at desc))[1] as results
      from searches where ${byPeople}
      group by normalized order by people desc, max(created_at) desc limit ${TOP_SEARCHES}`),
    rows<TopImage>(db, sql`with ${counted}, top as (
        select image_id, count(*)::int as total, max(created_at) as latest from events
        where image_id is not null and ${byPeople} group by image_id)
      select i.id, i.title, i.alt, i.color, f.key, top.total from top
      join images i on i.id = top.image_id and i.status = 'published'
      left join image_files f on f.image_id = i.id and f.variant = 'w320'
      order by top.total desc, top.latest desc limit ${TOP_IMAGES}`),
  ])
  const t = totals!
  const entries = (name: 'today' | 'week' | 'month' | 'all'): Entries => ({ people: t[`${name}_people`], visits: t[`${name}_visits`] })
  return {
    zone,
    since: t.since,
    totals: { today: entries('today'), week: entries('week'), month: entries('month'), all: entries('all') },
    days,
    app: t.app,
    actions: actions!,
    searches,
    images: images.map(({ key, ...image }) => ({ ...image, thumb: panelUrl(storage, secret, { id: image.id, status: 'published', key }) })),
  }
}
