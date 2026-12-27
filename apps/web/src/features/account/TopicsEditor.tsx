import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { Button } from '../../components/Button.tsx'
import { MoreError } from '../../components/ListState.tsx'
import { toast } from '../../components/toast-store.ts'
import { TopicPicker, TopicPickerSkeleton } from '../../components/TopicPicker.tsx'
import { api } from '../../lib/api.ts'
import { keys, queryClient } from '../../lib/query.ts'
import { useCategories } from '../../lib/use-categories.ts'

/** Cambiar los temas que dan forma al inicio. */
export function TopicsEditor({ saved }: { saved: string[] }) {
  const [draft, setDraft] = useState<string[]>()
  const categories = useCategories()
  const topics = draft ?? saved
  const save = useMutation({
    mutationFn: (next: string[]) => api.setTopics(next),
    onSuccess: (me) => {
      queryClient.setQueryData(keys.me, me)
      // El próximo inicio ya sale con los temas nuevos.
      queryClient.removeQueries({ queryKey: keys.feed() })
      setDraft(undefined)
      toast('Temas guardados')
    },
  })
  const changed = draft !== undefined && [...draft].sort().join() !== [...saved].sort().join()

  return (
    <section aria-labelledby="temas" className="mt-9">
      <h2 id="temas" className="text-xl font-bold">Tus temas</h2>
      <p className="mt-1 mb-5 text-suave">Tu inicio muestra más de lo que marques aquí.</p>
      {categories.isError
        ? <MoreError error={categories.error} onRetry={() => void categories.refetch()} />
        : categories.data
          ? <TopicPicker categories={categories.data} selected={topics} onChange={setDraft} />
          : <TopicPickerSkeleton />}
      {changed && (
        <div className="subir sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-10 mt-5 flex items-center gap-2 rounded-2xl border border-linea bg-elevado p-2 shadow-md md:bottom-4">
          <p className={save.isError ? 'min-w-0 flex-1 pl-2 text-sm text-peligro' : 'min-w-0 flex-1 pl-2 font-medium'} role={save.isError ? 'alert' : undefined}>
            {save.isError ? save.error.message : `${topics.length} ${topics.length === 1 ? 'tema' : 'temas'}`}
          </p>
          <Button variant="ghost" onClick={() => { save.reset(); setDraft(undefined) }}>Descartar</Button>
          <Button variant="primary" busy={save.isPending} onClick={() => save.mutate(topics)}>Guardar</Button>
        </div>
      )}
    </section>
  )
}
