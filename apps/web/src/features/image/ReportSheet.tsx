import { useMutation } from '@tanstack/react-query'
import type { ImageCard, ReportReason } from '@vizora/shared'
import { useState, type FormEvent } from 'react'
import { Button } from '../../components/Button.tsx'
import { Sheet } from '../../components/Sheet.tsx'
import { toast } from '../../components/toast-store.ts'
import { api } from '../../lib/api.ts'

/** Los tipos obligan a cubrir todos los motivos del contrato. Usar el esquema aquí traería zod a la web. */
const LABELS: Record<ReportReason, string> = {
  ofensiva: 'Es ofensiva o promueve el odio',
  sexual: 'Tiene contenido sexual',
  violenta: 'Es violenta',
  'persona-real': 'Se parece a una persona real',
  marca: 'Usa una marca o un personaje',
  otra: 'Otro motivo',
}

const REASONS = Object.keys(LABELS) as ReportReason[]

export function ReportSheet({ image, onClose }: { image: Pick<ImageCard, 'id' | 'title'>; onClose: () => void }) {
  const [reason, setReason] = useState<ReportReason>()
  const report = useMutation({
    mutationFn: (value: ReportReason) => api.report(image.id, value),
    onSuccess: () => { onClose(); toast('Gracias. La vamos a revisar.') },
  })
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (reason && !report.isPending) report.mutate(reason)
  }

  return (
    <Sheet title="¿Qué pasa con esta imagen?" onClose={onClose}>
      <form onSubmit={submit}>
        <fieldset>
          <legend className="sr-only">Motivo del reporte</legend>
          {REASONS.map((value) => (
            <label key={value} className="-mx-3 flex min-h-12 items-center gap-3 rounded-xl px-3 hover:bg-superficie">
              <input
                type="radio"
                name="motivo"
                value={value}
                checked={reason === value}
                onChange={() => setReason(value)}
                className="size-5 accent-acento"
              />
              {LABELS[value]}
            </label>
          ))}
        </fieldset>
        {report.isError && <p role="alert" className="mt-3 text-peligro">{report.error.message}</p>}
        <Button type="submit" variant="ink" size="lg" className="mt-5 w-full" disabled={!reason} busy={report.isPending}>
          Enviar reporte
        </Button>
      </form>
    </Sheet>
  )
}
