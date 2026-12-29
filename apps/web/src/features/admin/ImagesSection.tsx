import { useInfiniteQuery, useMutation } from '@tanstack/react-query'
import type { AdminCategory, AdminImage } from '@vizora/shared'
import { ImageOff } from '../../components/icons.ts'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Button } from '../../components/Button.tsx'
import { ErrorNotice, Notice } from '../../components/ListState.tsx'
import { MoreStatus } from '../../components/MoreStatus.tsx'
import { toast, toastError } from '../../components/toast-store.ts'
import { uniqueItems } from '../../lib/unique-items.ts'
import { adminApi, panelKeys, refresh, type ImageFilters } from './admin-api.ts'
import { plural, usd } from './format.ts'
import { Thumb } from './StatusBadge.tsx'

export function ImagesSection({ categories }: { categories: AdminCategory[] }) {
  const [filters, setFilters] = useState<ImageFilters>({ status: '', category: '' })
  const query = useInfiniteQuery({
    queryKey: panelKeys.images(filters),
    queryFn: ({ pageParam }) => adminApi.images(filters, pageParam),
    initialPageParam: 0,
    getNextPageParam: (last) => last.nextOffset,
  })
  const pages = query.data?.pages
  const items = pages && uniqueItems(pages)

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <Select label="Estado" value={filters.status} onChange={(status) => setFilters({ ...filters, status })}>
          <option value="">Todas</option>
          <option value="review">Por revisar</option>
          <option value="published">Publicadas</option>
          <option value="hidden">Ocultas</option>
          <option value="rejected">Rechazadas</option>
        </Select>
        <Select label="Categoría" value={filters.category} onChange={(category) => setFilters({ ...filters, category })}>
          <option value="">Todas</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </Select>
        {pages && <p role="status" className="py-2.5 text-sm text-suave">{plural(pages.at(-1)!.total, 'imagen', 'imágenes')}</p>}
      </div>

      {query.isError && !items && <ErrorNotice error={query.error} onRetry={() => void query.refetch()} />}
      {query.isPending && <MoreStatus loading error={null} onRetry={() => {}} />}
      {items && !items.length && <Notice icon={ImageOff} title="No hay imágenes con ese filtro" />}
      {!!items?.length && (
        <ul className="grid grid-cols-2 gap-x-3 gap-y-5 md:grid-cols-4 lg:grid-cols-6">
          {items.map((image) => <Card key={image.id} image={image} />)}
        </ul>
      )}
      {query.hasNextPage && !query.isFetchNextPageError && (
        <div className="mt-6 flex justify-center">
          <Button busy={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>Ver más</Button>
        </div>
      )}
      <MoreStatus loading={false} error={query.isFetchNextPageError && query.error} onRetry={() => void query.fetchNextPage()} />
    </div>
  )
}

function Card({ image }: { image: AdminImage }) {
  const isPublic = image.status === 'published'
  const change = useMutation({
    mutationFn: async () => {
      await adminApi.setStatus(image.id, isPublic ? 'hidden' : 'published')
      await refresh()
    },
    onSuccess: () => toast(isPublic ? 'Imagen oculta' : 'Publicada'),
    onError: (error) => toastError(error),
  })
  return (
    <li className="flex flex-col">
      {isPublic
        ? <Link to={`/i/${image.id}`} className="rounded-2xl"><Thumb image={image} /></Link>
        : <Thumb image={image} />}
      <p className="mt-2 line-clamp-2 text-sm leading-snug font-semibold">{image.title}</p>
      <p className="mb-2 text-sm text-suave">
        {image.category.name}
        <span className="block">{image.costUsd > 0 ? usd(image.costUsd) : 'Sin costo'}</span>
      </p>
      {image.status !== 'rejected' && (
        <Button className="mt-auto w-full" busy={change.isPending} onClick={() => change.mutate()} aria-label={`${isPublic ? 'Ocultar' : 'Publicar'}: ${image.title}`}>
          {isPublic ? 'Ocultar' : 'Publicar'}
        </Button>
      )}
    </li>
  )
}

function Select({ label, value, onChange, children }: {
  label: string; value: string; onChange: (value: string) => void; children: ReactNode
}) {
  return (
    <label className="flex-1 text-sm font-semibold sm:w-52 sm:flex-none">
      {label}
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1.5 block h-11 w-full rounded-xl border border-borde-campo bg-fondo px-3 text-base font-normal"
      >
        {children}
      </select>
    </label>
  )
}
