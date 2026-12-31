import type { AdminStats, Entries } from '@vizora/shared'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { ErrorNotice } from '../../components/ListState.tsx'
import { MoreStatus } from '../../components/MoreStatus.tsx'
import { mediaUrl } from '../../lib/platform.ts'
import { adminApi, panelKeys } from './admin-api.ts'
import { DayChart } from './DayChart.tsx'
import { plural } from './format.ts'

const ACTIONS: [keyof AdminStats['actions'], string][] = [
  ['open', 'Imágenes abiertas'], ['save', 'Guardadas'], ['download', 'Descargadas'],
  ['share', 'Compartidas'], ['search', 'Búsquedas'], ['accounts', 'Cuentas nuevas'],
]

export function StatsSection() {
  const query = useQuery({ queryKey: panelKeys.stats, queryFn: adminApi.stats, staleTime: 0, refetchInterval: 60_000 })
  const stats = query.data
  if (query.isError && !stats) return <ErrorNotice error={query.error} onRetry={() => void query.refetch()} />
  if (!stats) return <MoreStatus loading error={null} onRetry={() => {}} />
  if (!stats.since) {
    return (
      <div className="rounded-2xl bg-superficie p-5">
        <p className="font-bold">Todavía no ha entrado nadie desde que contamos las visitas.</p>
        <p className="mt-1 text-suave">Tus propias entradas no cuentan mientras tengas tu cuenta abierta.</p>
      </div>
    )
  }
  const { totals } = stats
  return (
    <div className="space-y-8">
      <section aria-labelledby="entradas">
        <h2 id="entradas" className="text-lg font-bold">Cuánta gente entró</h2>
        <dl className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4">
          <Tile label="Hoy" entries={totals.today} />
          <Tile label="Últimos 7 días" entries={totals.week} />
          <Tile label="Últimos 30 días" entries={totals.month} />
          <Tile label="Desde que contamos" entries={totals.all} />
        </dl>
        <p className="mt-2 text-sm text-suave">
          Contamos desde el {new Date(stats.since).toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' })}.
          Si alguien vuelve antes de media hora, es la misma visita. Una persona sin registrarse que usa dos aparatos suma dos.
          Tus entradas no suman mientras tengas tu cuenta abierta.
        </p>
      </section>
      <DayChart days={stats.days} />
      <section aria-labelledby="hicieron">
        <h2 id="hicieron" className="text-lg font-bold">Qué hicieron en 30 días</h2>
        <dl className="mt-3 grid grid-cols-2 gap-x-6 md:grid-cols-3">
          {ACTIONS.map(([key, label]) => (
            <div key={key} className="flex items-baseline justify-between gap-3 border-b border-linea py-2.5">
              <dt>{label}</dt><dd className="text-lg font-bold tabular-nums">{stats.actions[key].toLocaleString('es')}</dd>
            </div>
          ))}
        </dl>
        {stats.app > 0 && <p className="mt-2 text-sm text-suave">{plural(stats.app, 'persona usó', 'personas usaron')} la app.</p>}
      </section>
      <div className="grid gap-8 md:grid-cols-2">
        <section aria-labelledby="buscado">
          <h2 id="buscado" className="text-lg font-bold">Lo más buscado</h2>
          {!stats.searches.length && <p className="mt-2 text-suave">Nadie ha buscado todavía.</p>}
          <ul className="mt-2 divide-y divide-linea">
            {stats.searches.map(({ query: text, people, results }) => (
              <li key={text} className="flex items-baseline justify-between gap-3 py-2.5">
                <span className="min-w-0 break-words">
                  <span className="font-semibold">{text}</span>
                  {results === 0 && <span className="block text-sm text-suave">No encontró nada</span>}
                </span>
                <span className="shrink-0 text-sm text-suave">{plural(people, 'persona', 'personas')}</span>
              </li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="gustaron">
          <h2 id="gustaron" className="text-lg font-bold">Las imágenes que más gustaron</h2>
          {!stats.images.length && <p className="mt-2 text-suave">Nadie ha abierto una imagen todavía.</p>}
          <ul className="mt-2 divide-y divide-linea">
            {stats.images.map((image) => (
              <li key={image.id}>
                <Link to={`/i/${image.id}`} className="flex items-center gap-3 py-2 hover:underline">
                  <img
                    src={mediaUrl(image.thumb)} alt="" loading="lazy"
                    className="size-14 shrink-0 rounded-xl object-cover" style={{ backgroundColor: image.color }}
                  />
                  <span className="min-w-0 flex-1 font-semibold break-words">{image.title}</span>
                  <span className="shrink-0 text-sm text-suave">{plural(image.total, 'vez', 'veces')}</span>
                </Link>
              </li>
            ))}
          </ul>
          {stats.images.length > 0 && <p className="mt-1 text-sm text-suave">Suma las veces que la abrieron, guardaron, descargaron o compartieron.</p>}
        </section>
      </div>
    </div>
  )
}

function Tile({ label, entries }: { label: string; entries: Entries }) {
  return (
    <div className="rounded-2xl border border-linea p-4">
      <dt className="text-sm font-semibold text-suave">{label}</dt>
      <dd>
        <span className="block text-3xl font-bold">{entries.people.toLocaleString('es')}</span>
        <span className="block text-sm">{entries.people === 1 ? 'persona' : 'personas'}</span>
        <span className="block text-sm text-suave">{plural(entries.visits, 'visita', 'visitas')}</span>
      </dd>
    </div>
  )
}
