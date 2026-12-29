import { useInfiniteQuery, useMutation } from '@tanstack/react-query'
import type { AdminImage } from '@vizora/shared'
import { useState } from 'react'
import { Button, type ButtonProps } from '../../components/Button.tsx'
import { CircleCheck } from '../../components/icons.ts'
import { ErrorNotice, Notice } from '../../components/ListState.tsx'
import { MoreStatus } from '../../components/MoreStatus.tsx'
import { Sheet } from '../../components/Sheet.tsx'
import { toast, toastError } from '../../components/toast-store.ts'
import { mediaUrl } from '../../lib/platform.ts'
import { uniqueItems } from '../../lib/unique-items.ts'
import { adminApi, panelKeys, refresh } from './admin-api.ts'
import { plural } from './format.ts'

type Decision = 'published' | 'hidden'
const FILTERS = { status: 'review', category: '' }

/** Lo que creó el bot y nadie más ve. A propósito no hay "publicar todas": la idea es mirarlas. */
export function ReviewSection({ total }: { total: number }) {
  const [openId, setOpenId] = useState<string | null>(null)
  // Las ya decididas salen de la lista al instante, sin esperar a que se vuelva a pedir.
  const [decided, setDecided] = useState<ReadonlySet<string>>(new Set())
  const query = useInfiniteQuery({
    queryKey: panelKeys.images(FILTERS),
    queryFn: ({ pageParam }) => adminApi.images(FILTERS, pageParam),
    initialPageParam: 0,
    getNextPageParam: (last) => last.nextOffset,
    staleTime: 0,
  })
  const items = query.data && uniqueItems(query.data.pages).filter((image) => !decided.has(image.id))
  const open = items?.find((image) => image.id === openId)

  const decide = useMutation({
    mutationFn: ({ image, status }: { image: AdminImage; status: Decision }) => adminApi.setStatus(image.id, status),
    onSuccess: (_, { image, status }) => {
      const at = items?.findIndex((i) => i.id === image.id) ?? -1
      if (openId) setOpenId(items?.[at + 1]?.id ?? items?.[at - 1]?.id ?? null)
      setDecided((before) => new Set(before).add(image.id))
      toast(status === 'published' ? 'Publicada' : 'Descartada')
      void refresh()
    },
    onError: (error) => toastError(error),
  })
  /** Un botón a la vez: mientras una se guarda, las demás esperan. */
  const button = (image: AdminImage, status: Decision): Partial<ButtonProps> => {
    const mine = decide.isPending && decide.variables.image.id === image.id && decide.variables.status === status
    return { busy: mine, disabled: decide.isPending && !mine, onClick: () => decide.mutate({ image, status }) }
  }

  if (query.isError && !items) return <ErrorNotice error={query.error} onRetry={() => void query.refetch()} />
  if (!items) return <MoreStatus loading error={null} onRetry={() => {}} />
  if (!items.length && !query.isFetching) {
    return <Notice icon={CircleCheck} title="No hay imágenes por revisar" text="Cuando el bot cree nuevas, las verás aquí antes de que salgan en la página." />
  }
  return (
    <>
      <p className="mb-5 max-w-prose text-suave">
        Las creó el bot y solo tú las ves. Toca una para verla en grande. Las que descartes quedan en Imágenes, como ocultas.
      </p>
      <ul className="grid grid-cols-2 gap-x-3 gap-y-6 md:grid-cols-3 md:gap-x-4 lg:grid-cols-4 xl:grid-cols-5">
        {items.map((image) => (
          <li key={image.id} className="flex flex-col">
            <button
              type="button" onClick={() => setOpenId(image.id)} aria-label={`Ver en grande: ${image.title}`}
              className="aspect-[2/3] overflow-hidden rounded-2xl" style={{ background: image.color }}
            >
              <img src={mediaUrl(image.thumb)} alt={image.alt} loading="lazy" decoding="async" className="size-full object-cover" />
            </button>
            <p className="mt-2 line-clamp-2 text-sm leading-snug font-semibold">{image.title}</p>
            <p className="mb-2 text-sm text-suave">{image.category.name}</p>
            <div className="mt-auto flex flex-col gap-2 sm:flex-row">
              <Button variant="ink" className="px-3 sm:flex-1" aria-label={`Publicar: ${image.title}`} {...button(image, 'published')}>Publicar</Button>
              <Button className="px-3 sm:flex-1" aria-label={`Descartar: ${image.title}`} {...button(image, 'hidden')}>Descartar</Button>
            </div>
          </li>
        ))}
      </ul>
      {query.hasNextPage && !query.isFetchNextPageError && (
        <div className="mt-6 flex justify-center">
          <Button busy={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>Ver más</Button>
        </div>
      )}
      <MoreStatus loading={false} error={query.isFetchNextPageError && query.error} onRetry={() => void query.fetchNextPage()} />

      {open && (
        <Sheet title={open.title} onClose={() => setOpenId(null)}>
          <p className="-mt-2 mb-3 text-suave">{open.category.name} · {plural(total, 'imagen', 'imágenes')} por revisar</p>
          <img
            key={open.id} src={mediaUrl(open.large)} alt={open.alt}
            className="mx-auto h-[56dvh] w-auto max-w-full rounded-2xl object-contain" style={{ background: open.color }}
          />
          <div className="mt-4 flex gap-2">
            <Button size="lg" className="flex-1" {...button(open, 'hidden')}>Descartar</Button>
            <Button size="lg" variant="primary" className="flex-1" {...button(open, 'published')}>Publicar</Button>
          </div>
        </Sheet>
      )}
    </>
  )
}
