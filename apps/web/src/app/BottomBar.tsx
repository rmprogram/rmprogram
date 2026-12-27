import { NavLink } from 'react-router'
import { cx } from '../components/cx.ts'
import { useHomeTap } from '../features/home/home-tap.ts'
import { NAV } from './nav.ts'

/** Barra inferior del celular. */
export function BottomBar() {
  const onHomeTap = useHomeTap()
  return (
    <nav
      aria-label="Principal"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-linea bg-fondo pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul className="mx-auto grid h-16 max-w-md grid-cols-4">
        {NAV.map(({ to, label, icon: Icon }) => (
          <li key={to}>
            <NavLink
              to={to}
              end={to === '/'}
              onClick={to === '/' ? onHomeTap : undefined}
              className={({ isActive }) => cx(
                'flex h-full flex-col items-center justify-center gap-0.5 text-xs outline-offset-[-3px]',
                isActive ? 'font-bold text-texto' : 'font-medium text-suave',
              )}
            >
              {({ isActive }) => (
                <>
                  <Icon aria-hidden className="size-6.5" weight={isActive ? 'fill' : 'bold'} />
                  {label}
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
