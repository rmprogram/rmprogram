import { Link, useLocation, useSearchParams } from 'react-router'
import { buttonClass } from '../components/Button.tsx'
import { useMe } from '../features/account/session.ts'
import { SearchBox } from '../features/search/SearchBox.tsx'

function AccountLinks() {
  const { data: me } = useMe()
  if (!me) return <span className="w-12" />
  if (!me.user) {
    return (
      <>
        <Link to="/entrar" className={buttonClass('ghost')}>Entrar</Link>
        <Link to="/registro" className={buttonClass('primary')}>Crear cuenta</Link>
      </>
    )
  }
  return (
    <Link to="/cuenta" aria-label="Tu cuenta" title="Tu cuenta" className="grid size-12 place-items-center rounded-full hover:bg-superficie-2">
      <span aria-hidden className="grid size-9 place-items-center rounded-full bg-acento-suave font-semibold uppercase">
        {me.user.name.charAt(0)}
      </span>
    </Link>
  )
}

/** Buscador a todo lo ancho y, a la derecha, la cuenta. En el celular, solo en la pantalla de buscar. */
export function TopBar() {
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  return (
    <>
      <header className="sticky top-0 z-20 hidden h-[76px] items-center gap-2 bg-fondo px-4 md:flex">
        <SearchBox className="mr-1 min-w-0 flex-1" />
        <AccountLinks />
      </header>
      {pathname === '/buscar' && !params.get('categoria') && (
        <header className="relative z-30 px-3 pt-[max(0.625rem,env(safe-area-inset-top))] pb-1.5 md:hidden"><SearchBox /></header>
      )}
    </>
  )
}
