import { Refresh } from '../components/icons.ts'
import { useEffect } from 'react'
import { useRouteError } from 'react-router'
import { Button } from '../components/Button.tsx'
import { Logo } from '../components/Logo.tsx'

/** Última red: una pantalla que no se pudo descargar o un error del propio código. */
export function ErrorPage() {
  const error = useRouteError()
  useEffect(() => { console.error(error) }, [error])
  const offline = !navigator.onLine
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center px-6 text-center">
      <Logo />
      <h1 className="mt-6 text-2xl font-bold">{offline ? 'Sin conexión' : 'Algo falló'}</h1>
      <p className="mt-2 text-suave">
        {offline ? 'Revisa tu internet e inténtalo otra vez.' : 'Vuelve a cargar la página para continuar.'}
      </p>
      <Button variant="ink" className="mt-6" onClick={() => window.location.reload()}>
        <Refresh aria-hidden className="size-4.5" />Reintentar
      </Button>
    </main>
  )
}
