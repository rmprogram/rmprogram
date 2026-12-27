import type { CreationStatus } from '@vizora/shared'
import { Sparkles } from '../../components/icons.ts'
import { Button } from '../../components/Button.tsx'
import { Masonry } from '../../components/Masonry.tsx'
import { IMAGES_PER_CREATION } from '../../lib/limits.ts'
import { inProgress, useCreation } from './use-creation.ts'

/** Por si la API no manda mensaje. */
const FALLBACK: Partial<Record<CreationStatus, string>> = {
  failed: 'No pudimos crear las imágenes. Inténtalo otra vez.',
  rejected: 'No podemos crear imágenes de eso. Prueba con otra idea.',
  budget: 'Hoy ya no podemos crear más imágenes. Vuelve mañana.',
}

/** "Crear imágenes de esto": aparece cuando hay pocos resultados. */
export function CreatePanel({ q, empty }: { q: string; empty: boolean }) {
  const { creation, error, requesting, create, retryProgress, lostTrack } = useCreation(q)
  const status = creation?.status

  if (status === 'done' && creation?.items.length) {
    return (
      <section aria-labelledby="creadas" className="mb-6">
        <h2 id="creadas" className="mb-3 px-1 text-lg font-bold md:px-0" role="status">Tus imágenes están listas</h2>
        <Masonry items={creation.items} label="Recién creadas" />
        {!empty && <h2 className="mt-8 mb-3 px-1 text-lg font-bold md:px-0">También encontramos</h2>}
      </section>
    )
  }

  if (inProgress(status) && !lostTrack) {
    return (
      <section className="mb-6 rounded-2xl bg-superficie p-5 md:p-6">
        <p role="status" className="font-bold">
          {status === 'pending' ? 'Tu pedido está en la fila' : `Creando ${IMAGES_PER_CREATION} imágenes`}
        </p>
        <p className="mt-0.5 mb-4 text-suave">Puede tardar un par de minutos. Aparecerán aquí.</p>
        <div className="grid max-w-sm grid-cols-2 gap-2 md:gap-4">
          {Array.from({ length: IMAGES_PER_CREATION }, (_, i) => (
            <span key={i} aria-hidden className="pulso grid aspect-2/3 place-items-center rounded-2xl bg-superficie-2 text-suave">
              <Sparkles className="size-7" />
            </span>
          ))}
        </div>
      </section>
    )
  }

  const problem = error?.message ?? (status && (creation?.message ?? FALLBACK[status]))
  // Con el límite alcanzado o una idea no permitida, repetir daría lo mismo.
  const closed = status === 'rejected' || status === 'budget'
  return (
    <section className="mb-6 flex flex-col gap-4 rounded-3xl bg-superficie p-5 md:flex-row md:items-center md:justify-between md:p-6">
      <div>
        <h2 className="text-lg leading-snug font-bold">
          {empty ? 'Todavía no hay imágenes de esto' : '¿No está lo que buscas?'}
        </h2>
        {problem
          ? <p role="alert" className="mt-1">{problem}</p>
          : <p className="mt-1 text-texto/85">Creamos {IMAGES_PER_CREATION} con IA y se quedan en la galería.</p>}
      </div>
      {!closed && (
        <Button variant="primary" size="lg" busy={requesting} onClick={lostTrack ? retryProgress : create}>
          {!requesting && !problem && <Sparkles aria-hidden className="size-5" />}
          {problem ? 'Reintentar' : 'Crear imágenes de esto'}
        </Button>
      )}
    </section>
  )
}
