import type { SpendSplit } from '@vizora/shared'
import { Warning } from '../../components/icons.ts'
import { usd } from './format.ts'

/** Rayas: lo apartado se distingue de lo confirmado sin depender del color. */
const STRIPES = 'bg-[repeating-linear-gradient(135deg,var(--acento)_0_3px,transparent_3px_6px)]'

export function SpendMeter({ label, spend, limit }: { label: string; spend: SpendSplit; limit: number }) {
  const used = spend.settledUsd + spend.reservedUsd
  const share = (value: number) => (limit > 0 ? Math.min(100, (value / limit) * 100) : 0)
  const settled = share(spend.settledUsd)
  const reserved = Math.min(100 - settled, share(spend.reservedUsd))
  const full = limit > 0 && used >= limit - 1e-9
  return (
    <section aria-label={label} className="rounded-2xl border border-linea p-4 md:p-5">
      <h3 className="text-sm font-semibold text-suave">{label}</h3>
      <p className="mt-1">
        <span className="text-3xl font-bold">{usd(used)}</span>
        {' '}<span className="whitespace-nowrap text-suave">de {usd(limit)}</span>
      </p>
      <div
        role="meter"
        aria-label={`Gasto: ${label}`}
        aria-valuemin={0}
        aria-valuemax={limit}
        aria-valuenow={Math.min(used, limit)}
        aria-valuetext={`${usd(used)} de ${usd(limit)}`}
        className="mt-3 flex h-4 gap-0.5 overflow-hidden rounded-full bg-superficie-2"
      >
        {settled > 0 && <span className="min-w-1 bg-acento" style={{ width: `${settled}%` }} />}
        {reserved > 0 && <span className={`min-w-1.5 ${STRIPES}`} style={{ width: `${reserved}%` }} />}
      </div>
      <dl className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
        <div className="flex items-center gap-2">
          <span aria-hidden className="size-3 rounded-sm bg-acento" />
          <dt className="text-suave">Confirmado</dt>
          <dd className="font-semibold">{usd(spend.settledUsd)}</dd>
        </div>
        <div className="flex items-center gap-2">
          <span aria-hidden className={`size-3 rounded-sm border border-acento ${STRIPES}`} />
          <dt className="text-suave">Apartado</dt>
          <dd className="font-semibold">{usd(spend.reservedUsd)}</dd>
        </div>
      </dl>
      {full && (
        <p className="mt-2 flex items-center gap-2 text-sm font-semibold text-peligro">
          <Warning aria-hidden className="size-4" />Límite alcanzado
        </p>
      )}
    </section>
  )
}
