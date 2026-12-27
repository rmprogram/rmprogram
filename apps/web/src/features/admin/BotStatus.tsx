import { useMutation } from '@tanstack/react-query'
import type { AdminSummary, BotStop } from '@vizora/shared'
import { CirclePause, CircleStop, Pause, Play } from '../../components/icons.ts'
import { useState } from 'react'
import { Button } from '../../components/Button.tsx'
import { toast, toastError } from '../../components/toast-store.ts'
import { adminApi, refresh } from './admin-api.ts'
import { Confirm } from './Confirm.tsx'
import { usd } from './format.ts'

function sentence(stopped: BotStop, { monthlyLimitUsd, dailyLimitUsd, trial }: AdminSummary['settings']): string {
  switch (stopped) {
    case 'paused': return 'El bot está en pausa: no crea imágenes hasta que lo reanudes.'
    case 'offline': return 'Hay pedidos esperando hace más de 5 minutos: el bot parece apagado. Revisa que esté encendido en el servidor.'
    case 'zero': return 'El límite del mes es 0: el bot no gasta nada.'
    case 'month': return trial
      ? `El bot llegó al límite de la prueba (${usd(monthlyLimitUsd)}) y no crea más hasta que subas el límite.`
      : `El bot llegó al límite del mes (${usd(monthlyLimitUsd)}) y no crea más hasta el mes que viene.`
    case 'day': return dailyLimitUsd > 0
      ? `El bot llegó al límite de hoy (${usd(dailyLimitUsd)}) y sigue mañana (UTC).`
      : 'El límite del día es 0: el bot no crea por su cuenta.'
  }
}

/** La frase de arriba: solo aparece cuando algo frena al bot. */
export function StopNotice({ summary }: { summary: AdminSummary }) {
  if (!summary.stopped) return null
  const Icon = summary.stopped === 'paused' ? CirclePause : CircleStop
  return (
    <p role="status" className="mb-5 flex items-start gap-3 rounded-2xl border-2 border-texto px-4 py-3 font-semibold">
      <Icon aria-hidden className="mt-0.5 size-5 shrink-0" />
      {sentence(summary.stopped, summary.settings)}
    </p>
  )
}

export function PauseButton({ paused }: { paused: boolean }) {
  const [asking, setAsking] = useState(false)
  const set = async (botPaused: boolean) => {
    await adminApi.saveSettings({ botPaused })
    await refresh()
    toast(botPaused ? 'Bot en pausa' : 'Bot reanudado')
  }
  const resume = useMutation({ mutationFn: () => set(false), onError: (error) => toastError(error) })
  return (
    <>
      {paused
        ? <Button variant="primary" busy={resume.isPending} onClick={() => resume.mutate()}><Play aria-hidden className="size-4.5" />Reanudar el bot</Button>
        : <Button variant="ink" onClick={() => setAsking(true)}><Pause aria-hidden className="size-4.5" />Pausar el bot</Button>}
      {asking && (
        <Confirm title="¿Pausar el bot?" action="Pausar" run={() => set(true)} onClose={() => setAsking(false)}>
          <p>No va a crear imágenes, ni las diarias ni las que pidan en el buscador, hasta que lo reanudes.</p>
          <p>Lo que ya se envió a OpenAI se cobra igual.</p>
        </Confirm>
      )}
    </>
  )
}
