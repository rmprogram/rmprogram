import { brand, type ImageCard, type ImageDetail } from '@vizora/shared'
import { ArrowLeft, ImageOff } from 'lucide-react'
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
      <div className="px-2 md:px-6">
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
      <article className="mx-auto sm:max-w-xl lg:relative lg:max-w-6xl lg:px-20 lg:pt-3">
        <div className="sticky top-[env(safe-area-inset-top)] z-20 flex h-14 items-center justify-between bg-fondo px-1 md:top-[76px] lg:absolute lg:top-3 lg:left-4 lg:h-auto lg:px-0">
          <BackButton />
          <span className="lg:hidden">{image && <ImageMenu image={image} />}</span>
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

function BackButton() {
  const navigate = useNavigate()
  const { key } = useLocation()
  // Quien llega por un enlace compartido no tiene página anterior aquí.
  const back = () => void (key === 'default' ? navigate('/', { replace: true }) : navigate(-1))
  return (
    <Button variant="ghost" size="icon" aria-label="Volver" onClick={back}>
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
    <div className="min-w-0 px-3 pt-4 lg:max-w-xl lg:flex-1 lg:px-5 lg:pt-3 xl:px-7 lg:pb-2">
      <div className="flex items-start justify-between gap-3">
        <h1 tabIndex={-1} className="min-w-0 flex-1 text-2xl leading-tight font-bold wrap-anywhere lg:text-[2.125rem]">
          {image?.title ?? <span className="pulso block h-8 w-3/4 rounded-lg bg-superficie"><span className="sr-only">Cargando imagen</span></span>}
        </h1>
        <span className="-mr-2 hidden lg:block">{image && <ImageMenu image={image} />}</span>
      </div>
      <div className="flex flex-wrap gap-2 pt-4 lg:pt-6">
        {image && <SaveButton card={image} className="flex-1" />}
        {detail
          ? <ShareActions image={detail} />
          : <span aria-hidden className="pulso h-12 flex-[1.4] rounded-xl bg-superficie" />}
      </div>
      {detail?.description && <p className="mt-5 text-suave lg:mt-6">{detail.description}</p>}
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
