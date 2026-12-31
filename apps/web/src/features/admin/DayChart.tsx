import type { AdminStats } from '@vizora/shared'
import { useState, type KeyboardEvent, type PointerEvent } from 'react'
import { cx } from '../../components/cx.ts'
import { dayAt, dayLabel, niceTop } from './day-chart.ts'
import { plural } from './format.ts'

const STEPS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowDown: -1, ArrowUp: 1 }

/** Personas por día. El dato del día señalado se lee arriba, así funciona igual con el dedo, el ratón o el teclado. */
export function DayChart({ days }: { days: AdminStats['days'] }) {
  const last = days.length - 1
  const [chosen, choose] = useState<number | null>(null)
  const at = Math.min(chosen ?? last, last)
  const day = days[at]!
  const top = niceTop(Math.max(...days.map((d) => d.people)))
  const name = at === last ? 'Hoy' : dayLabel(day.day)
  const detail = `${plural(day.people, 'persona', 'personas')}, ${plural(day.visits, 'visita', 'visitas')}`

  const point = (event: PointerEvent<HTMLElement>) => {
    const { left, width } = event.currentTarget.getBoundingClientRect()
    choose(dayAt(event.clientX - left, width, days.length))
  }
  const key = (event: KeyboardEvent) => {
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? last : at + (STEPS[event.key] ?? 0)
    if (next === at) return
    event.preventDefault()
    choose(Math.max(0, Math.min(last, next)))
  }

  return (
    <section aria-labelledby="por-dia">
      <h2 id="por-dia" className="text-lg font-bold">Personas por día</h2>
      <p className="mt-1"><strong>{name}:</strong> {detail}</p>
      <div className="mt-3 flex gap-2">
        <div
          role="slider"
          tabIndex={0}
          aria-label="Día"
          aria-valuemin={0}
          aria-valuemax={last}
          aria-valuenow={at}
          aria-valuetext={`${name}: ${detail}`}
          onPointerDown={point}
          onPointerMove={point}
          onPointerLeave={(event) => { if (event.pointerType === 'mouse') choose(null) }}
          onKeyDown={key}
          className="relative flex h-44 min-w-0 flex-1 touch-pan-y items-end border-y border-linea md:h-56"
        >
          {days.map((d, i) => (
            <div key={d.day} className={cx('flex h-full min-w-0 flex-1 items-end justify-center px-px', chosen === i && 'bg-superficie-2')}>
              {d.people > 0 && (
                <div className="w-full max-w-6 rounded-t-sm bg-foco" style={{ height: `${(d.people / top) * 100}%` }} />
              )}
            </div>
          ))}
        </div>
        <div aria-hidden className="flex flex-col justify-between text-xs leading-none text-suave tabular-nums">
          <span>{top.toLocaleString('es')}</span><span>0</span>
        </div>
      </div>
      <div aria-hidden className="mt-1.5 flex justify-between pr-6 text-xs text-suave">
        <span>{dayLabel(days[0]!.day)}</span><span>{dayLabel(days[Math.floor(last / 2)]!.day)}</span><span>Hoy</span>
      </div>
      <details className="mt-3">
        <summary className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">Ver los números de cada día</summary>
        <table className="mt-1 w-full max-w-md text-left tabular-nums">
          <thead className="text-sm text-suave">
            <tr><th className="py-2 font-semibold">Día</th><th className="py-2 text-right font-semibold">Personas</th><th className="py-2 text-right font-semibold">Visitas</th></tr>
          </thead>
          <tbody className="divide-y divide-linea">
            {days.toReversed().map((d) => (
              <tr key={d.day}>
                <th scope="row" className="py-2 font-normal">{dayLabel(d.day)}</th>
                <td className="py-2 text-right font-semibold">{d.people}</td>
                <td className="py-2 text-right">{d.visits}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  )
}
