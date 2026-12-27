import { useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { Logo } from '../../components/Logo.tsx'
import { usePage } from '../../lib/use-page.ts'
import type { AuthMode } from './auth-prompt.ts'
import { AuthForm } from './AuthForm.tsx'
import { useMe } from './session.ts'

/** Solo rutas de esta misma página: `//otro.sitio` llevaría fuera. */
const safePath = (path: string | null) => (path && /^\/(?![/\\])/.test(path) ? path : '/')

function AuthPage({ mode, title, text }: { mode: AuthMode; title: string; text: string }) {
  usePage(title)
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { data: me } = useMe()
  const back = safePath(params.get('volver'))
  const signedIn = Boolean(me?.user)

  // También cubre a quien abre esta dirección con la sesión ya iniciada.
  useEffect(() => { if (signedIn) void navigate(back, { replace: true }) }, [signedIn, back, navigate])

  return (
    <div className="mx-auto max-w-md px-5 pt-[max(1.5rem,env(safe-area-inset-top))] md:pt-14">
      <Logo className="mb-6 md:hidden" />
      <h1 tabIndex={-1} className="text-3xl font-bold">{title}</h1>
      <p className="mt-2 mb-7 text-suave">{text}</p>
      <AuthForm
        mode={mode}
        onMode={(next) => void navigate({ pathname: `/${next}`, search: params.toString() }, { replace: true })}
        freshFeed
        onDone={() => {}}
      />
    </div>
  )
}

export const SignInPage = () => (
  <AuthPage mode="entrar" title="Entra en tu cuenta" text="Tus favoritos te esperan, en la web y en la app." />
)
export const SignUpPage = () => (
  <AuthPage mode="registro" title="Crea tu cuenta" text="Guarda lo que te guste y encuéntralo en cualquier dispositivo." />
)
