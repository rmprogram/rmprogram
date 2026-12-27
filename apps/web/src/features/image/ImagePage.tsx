import { brand, type ImageCard, type ImageDetail } from '@vizora/shared'
import { ArrowLeft, ImageOff } from '../../components/icons.ts'
import { useState, type CSSProperties } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { Button, buttonClass } from '../../components/Button.tsx'
import { cx } from '../../components/cx.ts'
import { srcSet } from '../../components/ImageTile.tsx'
import { ErrorNotice, Notice } from '../../components/ListState.tsx'
import { SaveButton } from '../../components/SaveButton.tsx'
import { RequestError } from '../../lib/http.ts'
import { mediaUrl } from '../../lib/platform.ts'
import { usePage } from '../../lib/use-page.ts'
import { ShareActions } from '../share/ShareActions.tsx'
import { ImageMenu } from './ImageMenu.tsx'
import { Similar } from './Similar.tsx'
import { useImage, useOpenEvent } from './use-image.ts'

export function ImagePage() {
  const { id = '' } = useParams()
  // Cada imagen empieza de cero: menús cerrados y foto sin cargar.
  return <OpenImage key={id} id={id} />
}

function OpenImage({ id }: { id: string }) {
  const { state } = useLocation()
  const query = useImage(id)
  // La tarjeta tocada ya trae foto y título: se muestra mientras llega el resto.
  const card = (state as { card?: ImageCard } | null)?.card
  const image: ImageCard | undefined = query.data ?? (card?.id === id ? card : undefined)
  const gone = query.error instanceof RequestError && query.error.status === 404

  usePage(gone ? 'Imagen no disponible' : image?.title)
  useOpenEvent(id, Boolean(query.data))

  if (query.isError && !query.data) {
    return (
      <div className="px-2 md:px-4">
        <div className="pt-2"><BackButton /></div>
        <h1 tabIndex={-1} className="sr-only">Imagen no disponible</h1>
        {gone
          ? (
            <Notice icon={ImageOff} title="Esta imagen ya no está disponible" text="Puede que se haya retirado de la galería.">
              <Link to="/" className={buttonClass('ink')}>Ver otras imágenes</Link>
            </Notice>
          )
          : <ErrorNotice error={query.error} onRetry={() => void query.refetch()} />}
      </div>
    )
  }

  return (
    <>
      <article className="mx-auto pt-[max(0.5rem,env(safe-area-inset-top))] sm:max-w-xl lg:relative lg:max-w-6xl lg:px-20 lg:pt-3">
        {/* En el celular flota sobre la imagen, sin quitarle espacio. */}
        <div className="sticky top-[calc(env(safe-area-inset-top)+0.75rem)] z-10 h-0 px-4 md:top-[88px] lg:absolute lg:top-3 lg:left-4 lg:px-0">
          <BackButton className="mt-2 rounded-full bg-fondo/90 shadow-md lg:mt-0 lg:bg-transparent lg:shadow-none" />
        </div>
        <div className="lg:flex lg:min-h-112 lg:rounded-[1.75rem] lg:border lg:border-linea lg:p-4">
          <Picture image={image} />
          <Info image={image} detail={query.data} />
        </div>
      </article>
      <Similar id={id} />
    </>
  )
}

function BackButton({ className }: { className?: string }) {
  const navigate = useNavigate()
  const { key } = useLocation()
  // Quien llega por un enlace compartido no tiene página anterior aquí.
  const back = () => void (key === 'default' ? navigate('/', { replace: true }) : navigate(-1))
  return (
    <Button variant="ghost" size="icon" aria-label="Volver" title="Volver" onClick={back} className={className}>
      <ArrowLeft aria-hidden className="size-6" />
    </Button>
  )
}

function Picture({ image }: { image?: ImageCard }) {
  const [ready, setReady] = useState(false)
  if (!image) return <div aria-hidden className="pulso mx-2 aspect-2/3 rounded-2xl bg-superficie lg:mx-0 lg:w-96" />
  const ratio = image.width / image.height
  return (
    <div
      className="relative mx-2 overflow-hidden rounded-2xl lg:mx-0 lg:w-[min(48%,calc((100dvh-9.5rem)*var(--forma)))] xl:w-[min(54%,calc((100dvh-9.5rem)*var(--forma)))] lg:shrink-0 lg:self-start"
      style={{ aspectRatio: ratio, backgroundColor: image.color, '--forma': ratio } as CSSProperties}
    >
      {/* La copia que ya se vio en la tarjeta, mientras llega la nítida. */}
      {!ready && <img src={mediaUrl(image.src.w640)} alt="" className="absolute inset-0 size-full object-cover" />}
      <img
        src={mediaUrl(image.src.w1080)}
        srcSet={srcSet(image)}
        sizes="(min-width: 1024px) 560px, (min-width: 640px) 576px, 100vw"
        alt={image.alt}
        width={image.width}
        height={image.height}
        fetchPriority="high"
        ref={(img) => { if (img?.complete && img.naturalWidth) setReady(true) }}
        onLoad={() => setReady(true)}
        className={cx('relative size-full object-cover', !ready && 'opacity-0')}
      />
    </div>
  )
}

function Info({ image, detail }: { image?: ImageCard; detail?: ImageDetail }) {
  return (
    <div className="min-w-0 px-3 pt-3 lg:max-w-xl lg:flex-1 lg:px-5 lg:pt-1 xl:px-7 lg:pb-2">
      <div className="flex flex-wrap items-center gap-1">
        {detail
          ? <ShareActions image={detail} />
          : <span aria-hidden className="pulso h-12 w-44 rounded-2xl bg-superficie" />}
        {image && <ImageMenu image={image} />}
        {image && <SaveButton card={image} className="ml-auto" />}
      </div>
      <h1 tabIndex={-1} className="mt-4 text-2xl leading-tight font-bold wrap-anywhere lg:mt-7 lg:text-[2.125rem]">
        {image?.title ?? <span className="pulso block h-8 w-3/4 rounded-lg bg-superficie"><span className="sr-only">Cargando imagen</span></span>}
      </h1>
      {detail?.description && <p className="mt-3 text-suave lg:mt-4">{detail.description}</p>}
      {detail && (
        <ul aria-label="Temas" className="mt-4 flex flex-wrap gap-x-1 gap-y-1 lg:mt-5">
          <li>
            <Link to={`/buscar?categoria=${encodeURIComponent(detail.category.id)}`} className={buttonClass('soft', 'md', 'mr-1 px-3.5')}>
              {detail.category.name}
            </Link>
          </li>
          {detail.tags.map((tag) => (
            <li key={tag}>
              <Link to={`/buscar?q=${encodeURIComponent(tag)}`} className="inline-flex h-11 items-center rounded-xl px-2 font-medium text-suave hover:bg-superficie hover:text-texto">
                #{tag}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-4 text-sm text-suave">{brand.aiNotice}</p>
    </div>
  )
}
