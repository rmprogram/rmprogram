import { Heart } from 'lucide-react'
import { Link, NavLink, useLocation, useSearchParams } from 'react-router'
import { buttonClass } from '../components/Button.tsx'
import { cx } from '../components/cx.ts'
import { Logo } from '../components/Logo.tsx'
import { useMe } from '../features/account/session.ts'
import { useHomeTap } from '../features/home/home-tap.ts'
import { SearchBox } from '../features/search/SearchBox.tsx'

const textLink = ({ isActive }: { isActive: boolean }) => cx(
  'inline-flex h-11 items-center rounded-xl px-3 font-semibold transition-colors lg:px-4 duration-150',
  isActive ? 'bg-acento-suave text-acento' : 'hover:bg-superficie',
)

function AccountLinks() {
  const { data: me } = useMe()
  if (!me) return <span className="w-32 lg:w-52" />
  if (!me.user) {
    return (
      <>
        <Link to="/entrar" className={buttonClass('ghost', 'md', 'hidden lg:inline-flex')}>Entrar</Link>
        <Link to="/registro" className={buttonClass('primary')}>Crear cuenta</Link>
      </>
    )
  }
  return (
    <Link to="/cuenta" aria-label="Tu cuenta" className="grid size-11 place-items-center rounded-full hover:bg-superficie">
      <span aria-hidden className="grid size-9 place-items-center rounded-full bg-acento font-bold text-sobre-acento uppercase">
        {me.user.name.charAt(0)}
      </span>
    </Link>
  )
}

/** Barra superior de computadora, siempre a la vista. */
function DesktopBar() {
  const onHomeTap = useHomeTap()
  const [params] = useSearchParams()
  return (
    <header className="sticky top-0 z-30 hidden bg-fondo md:block">
      <div className="flex h-[76px] items-center gap-2 px-6">
        <Link to="/" onClick={onHomeTap} className="-ml-1 flex h-11 min-w-11 shrink-0 items-center justify-center rounded-xl lg:mr-3 lg:ml-0">
          <Logo withName className="[&>span]:hidden lg:[&>span]:inline" />
        </Link>
        <nav aria-label="Principal" className="flex">
          <NavLink to="/" end onClick={onHomeTap} className={textLink}>Inicio</NavLink>
          <NavLink to="/buscar" className={({ isActive }) => textLink({ isActive: isActive && !params.get('q') })}>Categorías</NavLink>
        </nav>
        <SearchBox className="mx-1 min-w-0 flex-1 lg:mx-3" />
        <NavLink
          to="/favoritos"
          aria-label="Favoritos"
          title="Favoritos"
          className={({ isActive }) => cx('grid size-11 shrink-0 place-items-center rounded-xl hover:bg-superficie', isActive && 'text-acento')}
        >
          {({ isActive }) => <Heart aria-hidden className={cx('size-6', isActive && 'fill-current')} />}
        </NavLink>
        <AccountLinks />
      </div>
    </header>
  )
}

/** Logo y buscador del celular. Solo en inicio y buscar; se va con el scroll. */
function MobileBar() {
  return (
    <header className="relative z-30 flex items-center gap-3 px-3 pt-[max(0.625rem,env(safe-area-inset-top))] pb-1.5 md:hidden">
      <Link to="/" className="-mx-1 grid size-11 shrink-0 place-items-center rounded-xl"><Logo className="flex" /></Link>
      <SearchBox className="min-w-0 flex-1" />
    </header>
  )
}

export function TopBar() {
  const { pathname } = useLocation()
  return (
    <>
      <DesktopBar />
      {(pathname === '/' || pathname === '/buscar') && <MobileBar />}
    </>
  )
}
