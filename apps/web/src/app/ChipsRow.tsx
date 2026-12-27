import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { ChevronRight } from '../components/icons.ts'
import { tabClass } from '../components/tab.ts'
import { useMe } from '../features/account/session.ts'
import { useCategories } from '../lib/use-categories.ts'

/** Pestañas: "Para ti" y las categorías, con los temas elegidos primero. */
export function ChipsRow() {
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  const active = pathname === '/buscar' ? params.get('categoria') : null
  const { data: categories } = useCategories()
  const { data: me } = useMe()
  const row = useRef<HTMLUListElement>(null)
  const [more, setMore] = useState(false)

  // La flecha solo sale mientras queden pestañas a la derecha.
  useEffect(() => {
    const list = row.current!
    const check = () => setMore(list.scrollLeft + list.clientWidth < list.scrollWidth - 8)
    check()
    const observer = new ResizeObserver(check)
    observer.observe(list)
    list.addEventListener('scroll', check, { passive: true })
    return () => { observer.disconnect(); list.removeEventListener('scroll', check) }
  }, [categories])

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
    <nav aria-label="Categorías" className="relative min-w-0 flex-1">
      <ul ref={row} className="sin-barra relative flex gap-1 overflow-x-auto px-1 md:px-4">
        {chips.map(({ id, name }) => (
          <li key={id ?? 'para-ti'} className="shrink-0">
            <Link
              to={id ? `/buscar?categoria=${encodeURIComponent(id)}` : '/'}
              // El foco se queda en la fila para seguir probando categorías con el teclado.
              state={{ keepFocus: true }}
              aria-current={active === id ? 'page' : undefined}
              className={tabClass(active === id)}
            >
              {name}
            </Link>
          </li>
        ))}
        {!categories && [72, 96, 80, 110].map((width) => (
          <li key={width} aria-hidden className="pulso mx-2.5 my-3 h-5 shrink-0 rounded-md bg-superficie-2" style={{ width }} />
        ))}
      </ul>
      {more && (
        // Para el ratón: con el teclado o el dedo la fila ya se mueve sola.
        <button
          type="button"
          tabIndex={-1}
          aria-hidden
          onClick={() => row.current?.scrollBy({ left: row.current.clientWidth * 0.7, behavior: 'smooth' })}
          className="absolute inset-y-0 right-0 my-auto hidden size-10 place-items-center rounded-full bg-elevado shadow-md [@media(hover:hover)]:md:grid"
        >
          <ChevronRight aria-hidden className="size-5" />
        </button>
      )}
    </nav>
  )
}
