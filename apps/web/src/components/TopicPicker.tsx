import type { CategoryItem } from '@vizora/shared'
import { Check } from 'lucide-react'
import { mediaUrl } from '../lib/platform.ts'
import { cx } from './cx.ts'

type TopicPickerProps = { categories: CategoryItem[]; selected: string[]; onChange: (next: string[]) => void }

/** Temas con foto para marcar los que te gustan. */
export function TopicPicker({ categories, selected, onChange }: TopicPickerProps) {
  return (
    <ul className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-5 md:gap-4">
      {categories.map(({ id, name, cover }) => {
        const on = selected.includes(id)
        return (
          <li key={id}>
            <label className="group relative block">
              <input
                type="checkbox"
                className="peer absolute inset-0 size-full cursor-pointer opacity-0"
                checked={on}
                onChange={() => onChange(on ? selected.filter((topic) => topic !== id) : [...selected, id])}
              />
              <span
                className={cx(
                  'relative block aspect-square overflow-hidden rounded-2xl transition-[box-shadow,transform] duration-150',
                  'peer-focus-visible:outline-3 peer-focus-visible:outline-offset-5 peer-focus-visible:outline-acento',
                  on && 'scale-95 ring-3 ring-acento ring-offset-2 ring-offset-fondo',
                )}
                style={{ backgroundColor: cover?.color ?? 'var(--superficie)' }}
              >
                {cover && <img src={mediaUrl(cover.src.w320)} alt="" className="size-full object-cover" />}
                {on && (
                  <span className="absolute top-1.5 right-1.5 grid size-7 place-items-center rounded-full bg-acento text-sobre-acento">
                    <Check aria-hidden className="size-4.5" strokeWidth={3} />
                  </span>
                )}
              </span>
              <span className="mt-1.5 block text-center text-sm leading-tight font-semibold hyphens-auto">{name}</span>
            </label>
          </li>
        )
      })}
    </ul>
  )
}

export function TopicPickerSkeleton() {
  return (
    <div role="status" className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-5 md:gap-4">
      <span className="sr-only">Cargando temas</span>
      {Array.from({ length: 15 }, (_, i) => (
        <span key={i} aria-hidden className="pulso mb-7 block aspect-square rounded-2xl bg-superficie" />
      ))}
    </div>
  )
}
