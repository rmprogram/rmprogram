import { useQuery } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router'
import { cx } from '../../components/cx.ts'
import { ErrorNotice } from '../../components/ListState.tsx'
import { MoreStatus } from '../../components/MoreStatus.tsx'
import { adminApi, panelKeys } from './admin-api.ts'
import { StopNotice } from './BotStatus.tsx'
import { CategoriesSection } from './CategoriesSection.tsx'
import { ImagesSection } from './ImagesSection.tsx'
import { ReportsSection } from './ReportsSection.tsx'
import { ReviewSection } from './ReviewSection.tsx'
import { StatsSection } from './StatsSection.tsx'
import { SummarySection } from './SummarySection.tsx'

const TABS = [
  ['resumen', 'Resumen'], ['estadisticas', 'Estadísticas'], ['revisar', 'Por revisar'], ['imagenes', 'Imágenes'], ['reportes', 'Reportes'], ['categorias', 'Categorías'],
] as const

export function AdminPage() {
  const [params] = useSearchParams()
  const tab = TABS.find(([id]) => id === params.get('ver'))?.[0] ?? 'resumen'
  // Se refresca solo para que el gasto y los trabajos no queden viejos con la pantalla abierta.
  const query = useQuery({ queryKey: panelKeys.summary, queryFn: adminApi.summary, staleTime: 0, refetchInterval: 20_000 })
  const summary = query.data

  if (query.isError && !summary) return <ErrorNotice error={query.error} onRetry={() => void query.refetch()} />
  if (!summary) return <MoreStatus loading error={null} onRetry={() => {}} />

  return (
    <>
      <StopNotice summary={summary} />
      <nav aria-label="Secciones del panel" className="mb-6 flex flex-wrap gap-0.5 md:gap-1">
        {TABS.map(([id, label]) => (
          <Link
            key={id}
            to={id === 'resumen' ? '/panel' : `/panel?ver=${id}`}
            replace
            preventScrollReset
            aria-current={tab === id ? 'page' : undefined}
            className={cx(
              'flex h-11 items-center justify-center gap-1 rounded-xl px-2.5 text-sm font-semibold md:gap-1.5 md:px-4 md:text-base',
              tab === id ? 'bg-texto text-fondo' : 'hover:bg-superficie',
            )}
          >
            {label}
            {id === 'revisar' && <Pending count={summary.toReview} what="imágenes nuevas" />}
            {id === 'reportes' && <Pending count={summary.openReports} what="imágenes reportadas" />}
          </Link>
        ))}
      </nav>
      {tab === 'resumen' && <SummarySection summary={summary} />}
      {tab === 'estadisticas' && <StatsSection />}
      {tab === 'revisar' && <ReviewSection total={summary.toReview} />}
      {tab === 'imagenes' && <ImagesSection categories={summary.categories} />}
      {tab === 'reportes' && <ReportsSection />}
      {tab === 'categorias' && <CategoriesSection categories={summary.categories} />}
    </>
  )
}

/** Cuántas esperan una decisión del dueño. */
function Pending({ count, what }: { count: number; what: string }) {
  if (!count) return null
  return (
    <span className="rounded-full bg-peligro px-1.5 text-xs leading-5 font-bold text-sobre-peligro">
      {count}<span className="sr-only"> {what}</span>
    </span>
  )
}
