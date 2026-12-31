import { lazy, Suspense, useEffect } from 'react'
import { Outlet, ScrollRestoration, useLocation, useNavigation, type Location } from 'react-router'
import { Toast } from '../components/Toast.tsx'
import { authPrompt } from '../features/account/auth-prompt.ts'
import { renewSessionOnce, watchSession } from '../features/account/session.ts'
import { sendImpressionsOnLeave } from '../lib/impressions.ts'
import { watchVisits } from '../lib/visits.ts'
import { preloadScreens } from './screens.ts'
import { BottomBar } from './BottomBar.tsx'
import { FeedBar } from './FeedBar.tsx'
import { SideRail } from './SideRail.tsx'
import { TopBar } from './TopBar.tsx'

const AuthSheet = lazy(() => import('../features/account/AuthSheet.tsx').then((m) => ({ default: m.AuthSheet })))

/** Recargar trae imágenes nuevas, así que las posiciones guardadas solo valen durante esta visita. */
const visit = Math.random().toString(36).slice(2)
const scrollKey = ({ pathname, key }: Location) => `${visit}:${pathname === '/' ? '/' : key}`

/** Estructura común: barras, contenido, avisos y la ventana de cuenta. */
export function AppShell() {
  const { pathname } = useLocation()
  const navigation = useNavigation()
  const prompt = authPrompt.use()

  useEffect(() => {
    watchSession()
    renewSessionOnce()
    sendImpressionsOnLeave()
    watchVisits()
    preloadScreens()
  }, [])
  // Cambiar de pantalla descarta lo que quedó pendiente de la anterior.
  useEffect(() => () => authPrompt.set(null), [pathname])

  return (
    <>
      <a
        href="#contenido"
        className="fixed top-2 left-2 z-50 -translate-y-20 rounded-xl bg-texto px-4 py-3 font-semibold text-fondo focus:translate-y-0"
      >
        Ir al contenido
      </a>
      {/* Detrás de la barra de estado del teléfono, para que el contenido no se vea pasar. */}
      <div aria-hidden className="fixed inset-x-0 top-0 z-40 h-[env(safe-area-inset-top)] bg-fondo" />
      <SideRail />
      <div className="md:pl-18">
        <TopBar />
        <FeedBar />
        <main
          id="contenido"
          tabIndex={-1}
          aria-busy={navigation.state !== 'idle'}
          className="pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-16"
        >
          <Outlet />
        </main>
      </div>
      <BottomBar />
      <Toast />
      {prompt && <Suspense><AuthSheet prompt={prompt} /></Suspense>}
      <ScrollRestoration getKey={scrollKey} />
    </>
  )
}
