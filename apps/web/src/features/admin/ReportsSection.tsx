import { useMutation, useQuery } from '@tanstack/react-query'
import type { AdminReport, ReportReason } from '@vizora/shared'
import { ShieldCheck } from '../../components/icons.ts'
import { Button } from '../../components/Button.tsx'
import { ErrorNotice, Notice } from '../../components/ListState.tsx'
import { MoreStatus } from '../../components/MoreStatus.tsx'
import { toast, toastError } from '../../components/toast-store.ts'
import { adminApi, panelKeys, refresh } from './admin-api.ts'
import { plural } from './format.ts'
import { Thumb } from './StatusBadge.tsx'

const REASONS: Record<ReportReason, string> = {
  ofensiva: 'Ofensiva', sexual: 'Contenido sexual', violenta: 'Violenta',
  'persona-real': 'Persona real', marca: 'Marca o personaje', otra: 'Otro motivo',
}

export function ReportsSection() {
  const query = useQuery({ queryKey: panelKeys.reports, queryFn: adminApi.reports, staleTime: 0 })
  if (query.isError && !query.data) return <ErrorNotice error={query.error} onRetry={() => void query.refetch()} />
  if (!query.data) return <MoreStatus loading error={null} onRetry={() => {}} />
  if (!query.data.items.length) {
    return <Notice icon={ShieldCheck} title="No hay reportes pendientes" text="Cuando alguien reporte una imagen, aparecerá aquí." />
  }
  return (
    <>
      <p className="mb-4 text-suave">
        Con 3 reportes de personas y redes distintas, la imagen se oculta sola hasta que decidas.
      </p>
      <ul className="grid gap-3 md:grid-cols-2">
        {query.data.items.map((report) => <Row key={report.imageId} report={report} />)}
      </ul>
    </>
  )
}

function Row({ report }: { report: AdminReport }) {
  const resolve = useMutation({
    mutationFn: async (action: 'keep' | 'hide') => {
      await adminApi.resolve(report.imageId, action)
      await refresh()
      toast(action === 'keep' ? 'Sigue publicada' : 'Imagen oculta')
    },
    onError: (error) => toastError(error),
  })
  const busy = (action: 'keep' | 'hide') => resolve.isPending && resolve.variables === action
  return (
    <li className="flex gap-4 rounded-2xl border border-linea p-3">
      <div className="w-28 shrink-0 self-start md:w-36"><Thumb image={report} /></div>
      <div className="flex min-w-0 flex-1 flex-col">
        <h2 className="leading-snug font-bold break-words">{report.title}</h2>
        <p className="mt-1 text-sm font-semibold">{plural(report.total, 'reporte', 'reportes')}</p>
        <ul className="text-sm text-suave">
          {report.reasons.map((r) => <li key={r.reason}>{REASONS[r.reason] ?? r.reason}: {r.count}</li>)}
        </ul>
        <div className="mt-auto flex flex-wrap gap-2 pt-3">
          <Button className="flex-1" busy={busy('keep')} disabled={resolve.isPending && !busy('keep')} onClick={() => resolve.mutate('keep')}>
            Mantener
          </Button>
          <Button variant="ink" className="flex-1" busy={busy('hide')} disabled={resolve.isPending && !busy('hide')} onClick={() => resolve.mutate('hide')}>
            Ocultar
          </Button>
        </div>
      </div>
    </li>
  )
}
