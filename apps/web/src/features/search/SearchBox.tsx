import { useQuery } from '@tanstack/react-query'
import { Search, X } from 'lucide-react'
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { cx } from '../../components/cx.ts'
import { api } from '../../lib/api.ts'
import { MAX_QUERY_LENGTH } from '../../lib/limits.ts'
import { keys } from '../../lib/query.ts'

function useDebounced(value: string, ms: number): string {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms)
    return () => clearTimeout(timer)
  }, [value, ms])
  return settled
}

/** Buscador con sugerencias mientras escribes. */
export function SearchBox({ className }: { className?: string }) {
  const [params] = useSearchParams()
  const current = params.get('q') ?? ''
  const [text, setText] = useState(current)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const input = useRef<HTMLInputElement>(null)
  const listId = useId()
  const navigate = useNavigate()

  // Al navegar, el campo muestra la búsqueda de la página.
  useEffect(() => { setText(current); setOpen(false) }, [current])

  const typed = useDebounced(text.trim(), 180)
  const { data } = useQuery({
    queryKey: keys.suggestions(typed.toLowerCase()),
    queryFn: ({ signal }) => api.suggestions(typed, { signal }),
    enabled: open && typed.length >= 2,
    placeholderData: (previous) => previous,
    staleTime: 5 * 60_000,
    // Son una ayuda: si fallan, se busca igual.
    retry: false,
  })
  const items = open && text.trim().length >= 2 ? data?.items ?? [] : []
  const shown = items.length > 0

  function go(value: string) {
    const q = value.trim()
    if (!q) return
    setText(q)
    setOpen(false)
    input.current?.blur()
    void navigate(`/buscar?q=${encodeURIComponent(q)}`)
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'Escape' && shown) {
      event.preventDefault()
      setOpen(false)
    } else if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && shown) {
      event.preventDefault()
      const step = event.key === 'ArrowDown' ? 1 : -1
      // Una posición extra para volver a lo escrito.
      setActive((active + 1 + step + items.length + 1) % (items.length + 1) - 1)
    }
  }

  return (
    <form
      role="search"
      className={cx('relative', className)}
      onSubmit={(event) => { event.preventDefault(); go(items[active] ?? text) }}
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false) }}
    >
      <Search aria-hidden className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-suave" />
      <input
        ref={input}
        role="combobox"
        aria-label="Buscar imágenes"
        aria-expanded={shown}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={shown && active >= 0 ? `${listId}-${active}` : undefined}
        value={text}
        onChange={(event) => { setText(event.target.value); setOpen(true); setActive(-1) }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        placeholder="Buscar ideas"
        maxLength={MAX_QUERY_LENGTH}
        enterKeyHint="search"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        className="h-12 w-full rounded-xl border border-transparent bg-superficie pr-12 pl-12 text-base outline-offset-0
          transition-colors duration-150 placeholder:text-suave hover:bg-superficie-2 focus:bg-fondo"
      />
      {text && (
        <button
          type="button"
          aria-label="Borrar búsqueda"
          onClick={() => { setText(''); input.current?.focus() }}
          className="absolute inset-y-0 right-0.5 my-auto grid size-11 place-items-center rounded-xl text-suave hover:text-texto"
        >
          <X aria-hidden className="size-5" />
        </button>
      )}
      <ul
        id={listId}
        role="listbox"
        aria-label="Sugerencias"
        hidden={!shown}
        className="absolute inset-x-0 top-full z-40 mt-2 overflow-hidden rounded-2xl border border-linea bg-elevado py-2 shadow-lg"
      >
        {items.map((item, i) => (
          <li
            key={item}
            id={`${listId}-${i}`}
            role="option"
            aria-selected={i === active}
            // Antes de que el campo pierda el foco y cierre la lista.
            onPointerDown={(event) => event.preventDefault()}
            onClick={() => go(item)}
            className={cx('flex min-h-11 cursor-pointer items-center gap-3 px-4 hover:bg-superficie', i === active && 'bg-superficie')}
          >
            <Search aria-hidden className="size-4 shrink-0 text-suave" />
            <span className="truncate">{item}</span>
          </li>
        ))}
      </ul>
    </form>
  )
}
