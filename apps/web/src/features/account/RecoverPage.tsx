import { useMutation } from '@tanstack/react-query'
import { CircleCheck, MailCheck } from 'lucide-react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Button, buttonClass } from '../../components/Button.tsx'
import { Field } from '../../components/Field.tsx'
import { RequestError } from '../../lib/http.ts'
import { usePage } from '../../lib/use-page.ts'
import { auth } from './auth-client.ts'
import { checkEmail, checkNewPassword } from './validation.ts'

export function RecoverPage() {
  usePage('Recuperar contraseña')
  const [params] = useSearchParams()
  const token = params.get('token')
  return (
    <div className="mx-auto max-w-md px-5 pt-[max(1.5rem,env(safe-area-inset-top))] md:pt-14">
      {token ? <NewPassword token={token} /> : <AskForLink />}
    </div>
  )
}

function Done({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <div role="status">
      <span className="mb-5 grid size-16 place-items-center rounded-2xl bg-acento-suave text-acento">{icon}</span>
      <h1 tabIndex={-1} className="text-3xl font-bold">{title}</h1>
      {children}
    </div>
  )
}

/** Paso 1: pedir el enlace. La respuesta es la misma exista o no la cuenta. */
function AskForLink() {
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string>()
  const request = useMutation({ mutationFn: auth.requestReset })

  if (request.isSuccess) {
    return (
      <Done icon={<MailCheck aria-hidden className="size-7" />} title="Revisa tu correo">
        <p className="mt-2 text-suave">
          Si <strong className="font-semibold wrap-anywhere text-texto">{email.trim()}</strong> tiene una cuenta, le llegará un enlace para
          cambiar la contraseña. Dura una hora. Mira también en correo no deseado.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link to="/entrar" className={buttonClass('ink')}>Volver a entrar</Link>
          <Button onClick={() => request.reset()}>Usar otro correo</Button>
        </div>
      </Done>
    )
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const problem = checkEmail(email.trim())
    setError(problem)
    if (!problem && !request.isPending) request.mutate(email.trim())
  }
  return (
    <>
      <h1 tabIndex={-1} className="text-3xl font-bold">Recupera tu contraseña</h1>
      <p className="mt-2 mb-7 text-suave">Escribe tu correo y te enviamos un enlace para poner una nueva.</p>
      <form noValidate onSubmit={submit} className="flex flex-col gap-4">
        <Field
          label="Correo" type="email" autoComplete="email" inputMode="email" autoCapitalize="none"
          value={email} onChange={(event) => setEmail(event.target.value)} error={error}
        />
        {request.isError && <p role="alert" className="text-peligro">{request.error.message}</p>}
        <Button type="submit" variant="primary" size="lg" busy={request.isPending} className="mt-1 w-full">Enviar enlace</Button>
        <Link to="/entrar" className={buttonClass('ghost')}>Volver a entrar</Link>
      </form>
    </>
  )
}

/** Paso 2: el enlace del correo trae el token. */
function NewPassword({ token }: { token: string }) {
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string>()
  const change = useMutation({ mutationFn: () => auth.resetPassword(token, password) })

  if (change.isSuccess) {
    return (
      <Done icon={<CircleCheck aria-hidden className="size-7" />} title="Contraseña cambiada">
        <p className="mt-2 text-suave">Entra con la nueva. Por seguridad cerramos las sesiones que tenías abiertas.</p>
        <Link to="/entrar" className={buttonClass('primary', 'lg', 'mt-6')}>Entrar</Link>
      </Done>
    )
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const problem = checkNewPassword(password)
    setError(problem)
    if (!problem && !change.isPending) change.mutate()
  }
  const expired = change.error instanceof RequestError && change.error.code === 'enlace-vencido'
  return (
    <>
      <h1 tabIndex={-1} className="text-3xl font-bold">Pon una contraseña nueva</h1>
      <p className="mt-2 mb-7 text-suave">La usarás en la web y en la app.</p>
      <form noValidate onSubmit={submit} className="flex flex-col gap-4">
        <Field
          label="Contraseña nueva" type="password" autoComplete="new-password" hint="Mínimo 8 caracteres"
          value={password} onChange={(event) => setPassword(event.target.value)} error={error}
        />
        {change.isError && <p role="alert" className="text-peligro">{change.error.message}</p>}
        {expired
          ? <Link to="/recuperar" className={buttonClass('primary', 'lg')}>Pedir otro enlace</Link>
          : <Button type="submit" variant="primary" size="lg" busy={change.isPending} className="mt-1 w-full">Cambiar contraseña</Button>}
      </form>
    </>
  )
}
