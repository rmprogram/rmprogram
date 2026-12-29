import { useMutation } from '@tanstack/react-query'
import type { AdminCategory } from '@vizora/shared'
import { ArrowDown, ArrowUp, Pencil } from '../../components/icons.ts'
import { useState, type FormEvent } from 'react'
import { Button } from '../../components/Button.tsx'
import { cx } from '../../components/cx.ts'
import { Field } from '../../components/Field.tsx'
import { toast, toastError } from '../../components/toast-store.ts'
import { adminApi, refresh } from './admin-api.ts'
import { plural } from './format.ts'

const MAX_NAME = 40

export function CategoriesSection({ categories }: { categories: AdminCategory[] }) {
  return (
    <div className="max-w-2xl">
      <NewCategory />
      <p className="mt-6 text-suave">
        Una categoría apagada no sale en el inicio ni en el buscador, y el bot no crea en ella. No se borra nada.
      </p>
      <ol className="mt-2 divide-y divide-linea">
        {categories.map((category, index) => (
          <Row key={category.id} category={category} index={index} last={index === categories.length - 1} />
        ))}
      </ol>
    </div>
  )
}

function NewCategory() {
  const [name, setName] = useState('')
  const create = useMutation({
    mutationFn: async () => {
      const created = await adminApi.createCategory(name)
      await refresh()
      return created
    },
    onSuccess: (created) => { setName(''); toast(`Categoría "${created.name}" creada`) },
  })
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (name.trim() && !create.isPending) create.mutate()
  }
  return (
    <form onSubmit={submit} className="flex items-end gap-2">
      <Field
        label="Nueva categoría" className="flex-1" value={name} maxLength={MAX_NAME} autoComplete="off"
        onChange={(event) => { setName(event.target.value); create.reset() }}
        error={create.error?.message}
      />
      <Button type="submit" variant="ink" size="lg" className={cx(create.isError && 'mb-6')} busy={create.isPending} disabled={!name.trim()}>
        Crear
      </Button>
    </form>
  )
}

function Row({ category, index, last }: { category: AdminCategory; index: number; last: boolean }) {
  const [draft, setDraft] = useState<string>()
  const update = useMutation({
    mutationFn: async (patch: Parameters<typeof adminApi.updateCategory>[1]) => {
      await adminApi.updateCategory(category.id, patch)
      await refresh()
    },
    onSuccess: () => setDraft(undefined),
    onError: (error) => { if (draft === undefined) toastError(error) },
  })
  const move = (position: number) => { if (!update.isPending) update.mutate({ position }) }
  const rename = (event: FormEvent) => {
    event.preventDefault()
    if (draft?.trim()) update.mutate({ name: draft })
  }

  if (draft !== undefined) {
    return (
      <li className="py-3">
        <form onSubmit={rename} className="space-y-2">
          <Field
            label={`Nuevo nombre para ${category.name}`} value={draft} maxLength={MAX_NAME} autoFocus autoComplete="off"
            onChange={(event) => { setDraft(event.target.value); update.reset() }}
            error={update.error?.message}
          />
          <div className="flex gap-2">
            <Button type="submit" variant="ink" busy={update.isPending} disabled={!draft.trim()}>Guardar</Button>
            <Button onClick={() => { setDraft(undefined); update.reset() }}>Cancelar</Button>
          </div>
        </form>
      </li>
    )
  }

  return (
    <li className="flex flex-wrap items-center gap-x-2 gap-y-1 py-2">
      <div className="min-w-0 basis-full sm:flex-1 sm:basis-0">
        <p className={cx('font-semibold break-words', !category.active && 'text-suave')}>
          {category.name}
          {!category.active && <span className="ml-2 rounded-md border border-current px-1.5 py-0.5 text-xs font-bold">Apagada</span>}
        </p>
        <p className="text-sm text-suave">
          {plural(category.published, 'publicada', 'publicadas')}
          {category.review > 0 && `, ${category.review} por revisar`}
          {category.hidden > 0 && `, ${plural(category.hidden, 'oculta', 'ocultas')}`}
        </p>
      </div>
      <Button variant="ghost" size="icon" aria-label={`Subir ${category.name}`} disabled={index === 0} onClick={() => move(index - 1)}>
        <ArrowUp aria-hidden className="size-5" />
      </Button>
      <Button variant="ghost" size="icon" aria-label={`Bajar ${category.name}`} disabled={last} onClick={() => move(index + 1)}>
        <ArrowDown aria-hidden className="size-5" />
      </Button>
      <Button variant="ghost" size="icon" aria-label={`Renombrar ${category.name}`} onClick={() => setDraft(category.name)}>
        <Pencil aria-hidden className="size-5" />
      </Button>
      <Button
        className="ml-auto w-28" busy={update.isPending && update.variables?.active !== undefined}
        aria-label={`${category.active ? 'Apagar' : 'Encender'} ${category.name}`}
        onClick={() => update.mutate({ active: !category.active })}
      >
        {category.active ? 'Apagar' : 'Encender'}
      </Button>
    </li>
  )
}
