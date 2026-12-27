import type { AdminJob, JobKind, JobStatus } from '@vizora/shared'
import { Ban, Check, CircleStop, Clock, Hourglass, LoaderCircle, X, type LucideIcon } from 'lucide-react'
import { usd, when } from './format.ts'

const KINDS: Record<JobKind, string> = {
  daily: 'Creación diaria', search: 'Pedido del buscador', load: 'Carga a mano', compare: 'Comparación de modelos',
}
const STATUSES: Record<JobStatus, [string, LucideIcon]> = {
  pending: ['En cola', Clock],
  running: ['Creando', LoaderCircle],
  waiting_batch: ['Esperando a OpenAI', Hourglass],
  done: ['Listo', Check],
  failed: ['Falló', X],
  rejected: ['No pasó el filtro', Ban],
  budget: ['Frenado por el límite', CircleStop],
}

export function JobList({ jobs }: { jobs: AdminJob[] }) {
  return (
    <section aria-labelledby="trabajos">
      <h2 id="trabajos" className="text-lg font-bold">Últimos trabajos del bot</h2>
      {!jobs.length && <p className="mt-2 text-suave">Todavía no hay ninguno.</p>}
      <ul className="mt-2 divide-y divide-linea">
        {jobs.map((job) => {
          const [status, Icon] = STATUSES[job.status]
          return (
            <li key={job.id} className="grid gap-x-4 gap-y-1 py-3 md:grid-cols-[minmax(0,1fr)_14rem_14rem]">
              <div className="min-w-0">
                <p className="font-semibold break-words">{KINDS[job.kind]}{job.query && `: ${job.query}`}</p>
                <p className="text-sm text-suave">{when(job.createdAt)}</p>
              </div>
              <p className="flex items-center gap-2 self-start font-semibold">
                <Icon aria-hidden className="size-4.5 shrink-0" />{status}
              </p>
              <p className="text-sm text-suave md:text-right">
                Pidió {job.requested}, publicó {job.published}
                <span className="block">{usd(job.costUsd)}</span>
              </p>
              {job.error && <p className="text-sm break-words text-peligro md:col-span-3">Error: {job.error}</p>}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
