import { useMutation } from '@tanstack/react-query'
import type { AdminSettings } from '@vizora/shared'
import { useState, type FormEvent } from 'react'
import { Button } from '../../components/Button.tsx'
import { Field } from '../../components/Field.tsx'
import { toast } from '../../components/toast-store.ts'
import { adminApi, refresh } from './admin-api.ts'
import { Confirm } from './Confirm.tsx'
import { usd } from './format.ts'

/** El monto al que el dueño piensa pasar cuando la prueba le convenza. */
const NEXT_MONTHLY_USD = 20
const MAX_USD = 500

type Limits = Pick<AdminSettings, 'monthlyLimitUsd' | 'dailyLimitUsd'>

const text = (value: number) => String(value).replace('.', ',')
const read = (value: string) => (/^\s*\d+([.,]\d+)?\s*$/.test(value) ? Number(value.trim().replace(',', '.')) : NaN)

function problem({ monthlyLimitUsd: month, dailyLimitUsd: day }: Limits) {
  const range = `Escribe un número de 0 a ${MAX_USD}.`
  return {
    month: month >= 0 && month <= MAX_USD ? undefined : range,
    day: !(day >= 0 && day <= MAX_USD) ? range
      : day > month ? 'El límite del día no puede ser mayor que el del mes.' : undefined,
  }
}

export function LimitsForm({ settings }: { settings: AdminSettings }) {
  const [draft, setDraft] = useState<{ month?: string; day?: string }>({})
  const [errors, setErrors] = useState<{ month?: string; day?: string }>({})
  const [raise, setRaise] = useState<Limits>()
  const month = draft.month ?? text(settings.monthlyLimitUsd)
  const day = draft.day ?? text(settings.dailyLimitUsd)

  async function save(limits: Limits) {
    await adminApi.saveSettings(limits)
    await refresh()
    setDraft({})
    toast('Límites guardados')
  }
  const direct = useMutation({ mutationFn: save })

  /** Subir un límite es autorizar más gasto: se confirma. Bajarlo se guarda sin preguntar. */
  function submit(limits: Limits) {
    const found = problem(limits)
    setErrors(found)
    direct.reset()
    if (found.month || found.day) return
    if (limits.monthlyLimitUsd > settings.monthlyLimitUsd || limits.dailyLimitUsd > settings.dailyLimitUsd) setRaise(limits)
    else direct.mutate(limits)
  }
  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    submit({ monthlyLimitUsd: read(month), dailyLimitUsd: read(day) })
  }

  return (
    <section aria-labelledby="limites" className="rounded-2xl bg-superficie p-4 md:p-5">
      <h2 id="limites" className="text-lg font-bold">Límites de gasto</h2>
      <form onSubmit={onSubmit} noValidate className="mt-3 flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-start">
        <Field
          label={settings.trial ? 'Para la prueba (USD)' : 'Al mes (USD)'} inputMode="decimal" className="sm:w-48" value={month} error={errors.month}
          onChange={(e) => setDraft({ ...draft, month: e.target.value })}
        />
        <Field
          label="Al día (USD)" inputMode="decimal" className="sm:w-48" value={day} error={errors.day}
          onChange={(e) => setDraft({ ...draft, day: e.target.value })}
        />
        <Button type="submit" variant="ink" size="lg" className="sm:mt-7" busy={direct.isPending}>Guardar límites</Button>
      </form>
      {direct.isError && <p role="alert" className="mt-3 text-peligro">{direct.error.message}</p>}
      {settings.trial && (
        <p className="mt-3 text-sm">Es el total de la prueba: no se renueva cada mes. Al subirlo termina la prueba y pasa a ser mensual.</p>
      )}
      <p className="mt-3 text-sm text-suave">Con 0 no se gasta nada. Las cargas que hagas a mano saltan el límite del día, nunca el otro.</p>
      {settings.monthlyLimitUsd < NEXT_MONTHLY_USD && (
        <Button
          variant="ghost" className="-ml-4 mt-1 underline underline-offset-4"
          onClick={() => submit({ monthlyLimitUsd: NEXT_MONTHLY_USD, dailyLimitUsd: settings.dailyLimitUsd })}
        >
          Subir a {NEXT_MONTHLY_USD} USD al mes
        </Button>
      )}
      {raise && (
        <Confirm title="¿Subir el límite?" action="Subir el límite" run={() => save(raise)} onClose={() => setRaise(undefined)}>
          <p className="font-semibold text-texto">El bot podrá gastar hasta {usd(raise.monthlyLimitUsd)} al mes.</p>
          <p>Al día, hasta {usd(raise.dailyLimitUsd)}. Se cobra en tu cuenta de OpenAI.</p>
        </Confirm>
      )}
    </section>
  )
}
