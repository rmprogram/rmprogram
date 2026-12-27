import { useEffect, useRef } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { cx } from '../components/cx.ts'
import { useMe } from '../features/account/session.ts'
import { useCategories } from '../lib/use-categories.ts'

/** "Para ti" y las categorías, con los temas elegidos primero. */
export function ChipsRow() {
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  const active = pathname === '/buscar' ? params.get('categoria') : null
  const { data: categories } = useCategories()
  const { data: me } = useMe()
  const row = useRef<HTMLUListElement>(null)

  useEffect(() => {
    const list = row.current
    const chip = list?.querySelector<HTMLElement>('[aria-current]')
    if (!list || !chip) return
    list.scrollTo({ left: chip.offsetLeft - (list.clientWidth - chip.offsetWidth) / 2 })
  }, [active, categories])

  const topics = me?.topics ?? []
  const rank = (id: string) => (topics.includes(id) ? topics.indexOf(id) : topics.length)
  const sorted = [...(categories ?? [])].sort((a, b) => rank(a.id) - rank(b.id))
  const chips = [{ id: null, name: 'Para ti' }, ...sorted]

  return (
    <nav aria-label="Categorías" className="min-w-0 flex-1">
      <ul ref={row} className="sin-barra relative flex gap-2 overflow-x-auto px-3 py-1.5 md:px-6">
        {chips.map(({ id, name }) => (
          <li key={id ?? 'para-ti'} className="shrink-0">
            <Link
              to={id ? `/buscar?categoria=${encodeURIComponent(id)}` : '/'}
              // El foco se queda en la fila para seguir probando categorías con el teclado.
              state={{ keepFocus: true }}
              aria-current={active === id ? 'page' : undefined}
              className={cx(
                'flex h-11 items-center rounded-xl px-4 text-[15px] font-semibold transition-colors duration-150 outline-offset-[-3px]',
                active === id ? 'bg-texto text-fondo' : 'bg-superficie hover:bg-superficie-2',
              )}
            >
              {name}
            </Link>
          </li>
        ))}
        {!categories && [72, 96, 80, 110].map((width) => (
          <li key={width} aria-hidden className="pulso h-11 shrink-0 rounded-xl bg-superficie" style={{ width }} />
        ))}
      </ul>
    </nav>
  )
}
