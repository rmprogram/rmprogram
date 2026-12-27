import { useMutation } from '@tanstack/react-query'
import { brand } from '@vizora/shared'
import { useEffect, useRef, useState } from 'react'
import { Button } from '../../components/Button.tsx'
import { ErrorNotice } from '../../components/ListState.tsx'
import { Logo } from '../../components/Logo.tsx'
import { TopicPicker, TopicPickerSkeleton } from '../../components/TopicPicker.tsx'
import { api } from '../../lib/api.ts'
import { MIN_TOPICS } from '../../lib/limits.ts'
import { keys, queryClient } from '../../lib/query.ts'
import { useCategories } from '../../lib/use-categories.ts'

/** Elegir temas la primera vez. Se puede saltar. */
export function Welcome({ onDone }: { onDone: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const [topics, setTopics] = useState<string[]>([])
  const categories = useCategories()
  const save = useMutation({
    mutationFn: () => api.setTopics(topics),
    onSuccess: (me) => { queryClient.setQueryData(keys.me, me); onDone() },
  })
  const missing = MIN_TOPICS - topics.length

  useEffect(() => {
    const element = dialog.current!
    element.showModal()
    title.current!.focus()
    document.documentElement.style.overflow = 'hidden'
    return () => { document.documentElement.style.overflow = ''; element.close() }
  }, [])

  return (
    <dialog
      ref={dialog}
      aria-labelledby="bienvenida"
      onCancel={(event) => { event.preventDefault(); onDone() }}
      className="h-dvh max-h-none w-screen max-w-none overflow-y-auto overscroll-contain bg-fondo text-texto"
    >
      <div className="mx-auto flex min-h-full max-w-4xl flex-col px-4 md:px-8">
        <header className="flex items-center justify-between pt-[max(1rem,env(safe-area-inset-top))] md:pt-8">
          <Logo withName />
          <Button variant="ghost" onClick={onDone} className="-mr-3">Saltar</Button>
        </header>
        <div className="pt-7 pb-6 md:pt-12 md:pb-8">
          <h1 id="bienvenida" ref={title} tabIndex={-1} className="text-3xl leading-tight font-bold md:text-5xl">¿Qué te gusta ver?</h1>
          <p className="mt-2 text-suave md:mt-3 md:text-lg">
            Elige {MIN_TOPICS} temas o más para armar tu inicio. {brand.aiNotice}.
          </p>
        </div>
        <div className="flex-1 pb-6">
          {categories.isError
            ? <ErrorNotice error={categories.error} onRetry={() => void categories.refetch()} />
            : categories.data
              ? <TopicPicker categories={categories.data} selected={topics} onChange={setTopics} />
              : <TopicPickerSkeleton />}
        </div>
        <footer className="sticky bottom-0 -mx-4 border-t border-linea bg-fondo px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:mx-0 md:px-0 md:py-4">
          {save.isError && <p role="alert" className="mb-2 text-center text-sm text-peligro">{save.error.message}</p>}
          <Button
            variant="primary"
            size="lg"
            className="w-full md:mx-auto md:flex md:w-80"
            disabled={missing > 0}
            busy={save.isPending}
            onClick={() => save.mutate()}
          >
            <span aria-live="polite">
              {missing <= 0 ? 'Ver mi inicio' : missing === MIN_TOPICS ? `Elige ${MIN_TOPICS} temas` : `Elige ${missing} más`}
            </span>
          </Button>
        </footer>
      </div>
    </dialog>
  )
}
