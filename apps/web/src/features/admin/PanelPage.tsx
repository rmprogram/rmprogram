import { Lock } from '../../components/icons.ts'
import { Link } from 'react-router'
import { buttonClass } from '../../components/Button.tsx'
import { ErrorNotice, Notice } from '../../components/ListState.tsx'
import { usePage } from '../../lib/use-page.ts'
import { useMe } from '../account/session.ts'
import { AdminPage } from './AdminPage.tsx'

/** Marco del panel: solo deja pasar al dueño. La API lo comprueba otra vez en cada ruta. */
export function PanelPage() {
  usePage('Panel')
  const me = useMe()
  return (
    <div className="mx-auto max-w-6xl px-4 pt-6 md:px-6">
      <h1 tabIndex={-1} className="mb-6 text-2xl font-bold md:text-3xl">Panel</h1>
      {me.isError && <ErrorNotice error={me.error} onRetry={() => void me.refetch()} />}
      {me.data?.user?.role === 'owner' && <AdminPage />}
      {me.data && me.data.user?.role !== 'owner' && (
        <Notice icon={Lock} title="Esta sección es solo para el dueño">
          {me.data.user
            ? <Link to="/" className={buttonClass('ink')}>Ir al inicio</Link>
            : <Link to="/entrar?volver=/panel" className={buttonClass('ink')}>Entrar</Link>}
        </Notice>
      )}
    </div>
  )
}
