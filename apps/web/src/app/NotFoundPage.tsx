import { Search } from '../components/icons.ts'
import { Link } from 'react-router'
import { buttonClass } from '../components/Button.tsx'
import { usePage } from '../lib/use-page.ts'

export function NotFoundPage() {
  usePage('Página no encontrada')
  return (
    <div className="mx-auto flex max-w-sm flex-col items-center px-6 py-20 text-center md:py-32">
      <span className="mb-5 grid size-16 place-items-center rounded-2xl bg-superficie text-suave">
        <Search aria-hidden className="size-7" />
      </span>
      <h1 tabIndex={-1} className="text-2xl font-bold">No encontramos esta página</h1>
      <p className="mt-2 text-suave">Puede que el enlace esté incompleto o que ya no exista.</p>
      <div className="mt-6 flex gap-3">
        <Link to="/" className={buttonClass('ink')}>Ir al inicio</Link>
        <Link to="/buscar" className={buttonClass('soft')}>Ver categorías</Link>
      </div>
    </div>
  )
}
