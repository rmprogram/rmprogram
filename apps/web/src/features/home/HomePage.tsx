import { lazy, Suspense, useState } from 'react'
import { ErrorNotice } from '../../components/ListState.tsx'
import { storage } from '../../lib/storage.ts'
import { usePage } from '../../lib/use-page.ts'
import { useMe } from '../account/session.ts'
import { FeedView } from './FeedView.tsx'

const Welcome = lazy(() => import('./Welcome.tsx').then((m) => ({ default: m.Welcome })))
const WELCOMED = 'bienvenida'

export function HomePage() {
  usePage('')
  const me = useMe()
  const [welcomed, setWelcomed] = useState(() => storage.get(WELCOMED) !== null)
  // Quien ya tiene temas en su cuenta no necesita elegirlos otra vez en este dispositivo.
  const welcome = !welcomed && me.data?.topics.length === 0

  const finish = () => {
    storage.set(WELCOMED, 'lista')
    setWelcomed(true)
  }

  return (
    <div className="px-2 md:px-6">
      <h1 tabIndex={-1} className="sr-only">Para ti</h1>
      {me.isError
        ? <ErrorNotice error={me.error} onRetry={() => void me.refetch()} />
        // El inicio espera a los temas: con ellos la primera carga ya es a tu gusto.
        : <FeedView enabled={Boolean(me.data) && !welcome} />}
      {welcome && <Suspense><Welcome onDone={finish} /></Suspense>}
    </div>
  )
}
