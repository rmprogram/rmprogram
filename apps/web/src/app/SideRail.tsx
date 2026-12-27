import { Link, NavLink, useSearchParams } from 'react-router'
import { Gear } from '../components/icons.ts'
import { Logo } from '../components/Logo.tsx'
import { useHomeTap } from '../features/home/home-tap.ts'
import { RAIL } from './nav.ts'

const cell = 'grid size-12 place-items-center rounded-2xl transition-colors duration-150 hover:bg-superficie-2'

/** Barra lateral de computadora: el logo y las secciones. La activa va rellena. */
export function SideRail() {
  const onHomeTap = useHomeTap()
  const [params] = useSearchParams()
  // Con una búsqueda abierta no se está en Categorías.
  const searching = Boolean(params.get('q'))
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-18 flex-col items-center border-r border-linea bg-fondo py-3.5 md:flex">
      <Link to="/" onClick={onHomeTap} className={cell}><Logo /></Link>
      <nav aria-label="Principal" className="mt-4">
        <ul className="flex flex-col gap-4">
          {RAIL.map(({ to, label, icon: Icon }) => (
            <li key={to}>
              <NavLink to={to} end={to === '/'} onClick={to === '/' ? onHomeTap : undefined} aria-label={label} title={label} className={cell}>
                {({ isActive }) => <Icon aria-hidden className="size-6.5" weight={isActive && !searching ? 'fill' : 'bold'} />}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <NavLink to="/cuenta" aria-label="Cuenta y ajustes" title="Cuenta y ajustes" className={`${cell} mt-auto`}>
        {({ isActive }) => <Gear aria-hidden className="size-6.5" weight={isActive ? 'fill' : 'bold'} />}
      </NavLink>
    </aside>
  )
}
