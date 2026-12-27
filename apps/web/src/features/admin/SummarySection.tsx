import type { AdminSummary } from '@vizora/shared'
import { PauseButton } from './BotStatus.tsx'
import { JobList } from './JobList.tsx'
import { LimitsForm } from './LimitsForm.tsx'
import { SpendMeter } from './SpendMeter.tsx'

export function SummarySection({ summary }: { summary: AdminSummary }) {
  const { settings, spend, jobs } = summary
  return (
    <div className="space-y-6">
      <section aria-labelledby="gasto">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 id="gasto" className="text-lg font-bold">Gasto del bot</h2>
          <PauseButton paused={settings.botPaused} />
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <SpendMeter label="Hoy" spend={spend.today} limit={settings.dailyLimitUsd} />
          <SpendMeter label={settings.trial ? 'Total de la prueba' : 'Este mes'} spend={spend.period} limit={settings.monthlyLimitUsd} />
        </div>
        <p className="mt-2 text-sm text-suave">
          Apartado es lo reservado para imágenes en camino. Los días y los meses se cuentan en UTC.
        </p>
      </section>
      <LimitsForm settings={settings} />
      <JobList jobs={jobs} />
    </div>
  )
}
