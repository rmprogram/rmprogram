import { useMutation } from '@tanstack/react-query'
import type { ImageCard } from '@vizora/shared'
import { useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { Button } from '../../components/Button.tsx'
import { Field } from '../../components/Field.tsx'
import { auth } from './auth-client.ts'
import type { AuthMode } from './auth-prompt.ts'
import { afterSignIn } from './session.ts'
import { checkEmail, checkNewPassword } from './validation.ts'

type AuthFormProps = {
  mode: AuthMode
  onMode: (mode: AuthMode) => void
  onDone: () => void
  /** Se guarda al terminar. */
  image?: ImageCard
  freshFeed?: boolean
}

type Errors = { email?: string; password?: string }

const TEXT = {
  registro: { submit: 'Crear cuenta', question: '¿Ya tienes cuenta?', other: 'entrar', change: 'Entra' },
  entrar: { submit: 'Entrar', question: '¿Todavía no tienes cuenta?', other: 'registro', change: 'Créala' },
} as const

export function AuthForm({ mode, onMode, onDone, image, freshFeed }: AuthFormProps) {
  const form = useRef<HTMLFormElement>(null)
  const [errors, setErrors] = useState<Errors>({})
  const text = TEXT[mode]
  const signingUp = mode === 'registro'

  const submit = useMutation({
    mutationFn: async ({ email, password }: { email: string; password: string }) => {
      await (signingUp ? auth.signUp : auth.signIn)(email, password)
      await afterSignIn({ image, freshFeed })
    },
    onSuccess: onDone,
  })

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (submit.isPending) return
    const data = new FormData(form.current!)
    const email = String(data.get('email')).trim()
    const password = String(data.get('password'))
    const next: Errors = {
      email: checkEmail(email),
      password: signingUp ? checkNewPassword(password) : password ? undefined : 'Escribe tu contraseña.',
    }
    setErrors(next)
    const wrong = next.email ? 'email' : next.password ? 'password' : null
    if (wrong) form.current!.querySelector<HTMLInputElement>(`[name=${wrong}]`)?.focus()
    else submit.mutate({ email, password })
  }

  return (
    <form ref={form} noValidate onSubmit={onSubmit} className="flex flex-col gap-4">
      <Field label="Correo" name="email" type="email" autoComplete="email" inputMode="email" autoCapitalize="none" error={errors.email} />
      <Field
        // Al cambiar entre registro y entrada, el navegador debe tratarla como otro campo.
        key={mode}
        label="Contraseña"
        name="password"
        type="password"
        autoComplete={signingUp ? 'new-password' : 'current-password'}
        hint={signingUp ? 'Mínimo 8 caracteres' : undefined}
        error={errors.password}
      />
      {!signingUp && (
        <Link to="/recuperar" className="-my-1 inline-flex h-11 items-center self-start text-[15px] font-semibold underline underline-offset-4">
          Olvidé mi contraseña
        </Link>
      )}
      {submit.isError && <p role="alert" className="text-peligro">{submit.error.message}</p>}
      <Button type="submit" variant="primary" size="lg" busy={submit.isPending} className="mt-1 w-full">{text.submit}</Button>
      {signingUp && (
        <p className="text-sm text-suave">
          Al crear tu cuenta aceptas los{' '}
          <Link to="/terminos" className="font-semibold text-texto underline underline-offset-2">Términos</Link> y la{' '}
          <Link to="/privacidad" className="font-semibold text-texto underline underline-offset-2">Privacidad</Link>, y
          confirmas que tienes 13 años o más.
        </p>
      )}
      <p className="flex items-center justify-center gap-1 border-t border-linea pt-3">
        {text.question}
        <button
          type="button"
          className="h-11 rounded-xl px-2 font-bold underline underline-offset-4"
          onClick={() => { submit.reset(); setErrors({}); onMode(text.other) }}
        >
          {text.change}
        </button>
      </p>
    </form>
  )
}
