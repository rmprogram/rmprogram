import { useMutation } from '@tanstack/react-query'
import { brand, type Me, type SessionUser } from '@vizora/shared'
import { ChevronRight, LogOut } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { Button, buttonClass } from '../../components/Button.tsx'
import { ErrorNotice } from '../../components/ListState.tsx'
import { toast, toastError } from '../../components/toast-store.ts'
import { usePage } from '../../lib/use-page.ts'
import { DeleteAccountSheet } from './DeleteAccountSheet.tsx'
import { afterSignOut, useMe } from './session.ts'
import { TopicsEditor } from './TopicsEditor.tsx'

export function AccountPage() {
  usePage('Cuenta')
  const me = useMe()
  return (
    <div className="mx-auto max-w-2xl px-4 pt-[max(1.25rem,env(safe-area-inset-top))] md:pt-8">
      <h1 tabIndex={-1} className="mb-5 text-2xl font-bold md:text-3xl">Cuenta</h1>
      {me.isError && <ErrorNotice error={me.error} onRetry={() => void me.refetch()} />}
      {me.isPending && <div className="pulso h-24 rounded-2xl bg-superficie" />}
      {me.data && <Sections me={me.data} />}
    </div>
  )
}

function Sections({ me }: { me: Me }) {
  return (
    <>
      {me.user ? <Profile user={me.user} /> : <Invite />}
      <TopicsEditor saved={me.topics} />
      <nav aria-label={`Sobre ${brand.name}`} className="mt-10 border-t border-linea pt-3">
        {me.user?.role === 'owner' && <Row to="/panel">Panel</Row>}
        <Row to="/privacidad">Privacidad</Row>
        <Row to="/terminos">Términos de uso</Row>
      </nav>
      {me.user && <Leave />}
      <p className="mt-6 pb-4 text-sm text-suave">{brand.aiNotice}.</p>
    </>
  )
}

function Row({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="-mx-3 flex h-12 items-center justify-between rounded-xl px-3 font-semibold hover:bg-superficie">
      {children}
      <ChevronRight aria-hidden className="size-5 text-suave" />
    </Link>
  )
}

function Profile({ user }: { user: SessionUser }) {
  return (
    <div className="flex items-center gap-4 rounded-2xl bg-superficie p-4 md:p-5">
      <span aria-hidden className="grid size-14 shrink-0 place-items-center rounded-full bg-acento text-2xl font-bold text-sobre-acento uppercase">
        {user.name.charAt(0)}
      </span>
      <div className="min-w-0">
        <p className="truncate text-lg font-bold">{user.name}</p>
        <p className="truncate text-suave">{user.email}</p>
      </div>
    </div>
  )
}

function Invite() {
  return (
    <div className="rounded-2xl bg-acento-suave p-5 md:p-6">
      <h2 className="text-xl font-bold">Guarda lo que te guste</h2>
      <p className="mt-1 text-texto/85">Con una cuenta tienes tus favoritos y tus gustos en la web y en la app.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Link to="/registro?volver=/cuenta" className={buttonClass('primary')}>Crear cuenta</Link>
        <Link to="/entrar?volver=/cuenta" className={buttonClass('ghost')}>Entrar</Link>
      </div>
    </div>
  )
}

function Leave() {
  const navigate = useNavigate()
  const [deleting, setDeleting] = useState(false)
  const signOut = useMutation({
    mutationFn: async () => {
      const { auth } = await import('./auth-client.ts')
      await auth.signOut()
      await afterSignOut()
    },
    onSuccess: () => { toast('Cerraste sesión'); void navigate('/') },
    onError: (error) => toastError(error),
  })
  return (
    <div className="mt-3 flex flex-wrap gap-2 border-t border-linea pt-5">
      <Button busy={signOut.isPending} onClick={() => signOut.mutate()}>
        {!signOut.isPending && <LogOut aria-hidden className="size-5" />}Cerrar sesión
      </Button>
      <Button variant="ghost" className="text-peligro!" onClick={() => setDeleting(true)}>Borrar cuenta</Button>
      {deleting && <DeleteAccountSheet onClose={() => setDeleting(false)} />}
    </div>
  )
}
