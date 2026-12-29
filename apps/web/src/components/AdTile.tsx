import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { adClient, adSlot, loadAds, requestAd } from '../lib/ads.ts'
import { buttonClass } from './Button.tsx'
import { cx } from './cx.ts'
import { AD_LABEL, type Tile } from './masonry-layout.ts'

/** Un anuncio de Google, con su etiqueta y separado de las imágenes. Si no hay ninguno, el espacio lleva a las categorías. */
export function AdTile({ place }: { place: Tile }) {
  const ref = useRef<HTMLModElement>(null)
  const [empty, setEmpty] = useState(false)

  useEffect(() => {
    const unit = ref.current!
    const answer = new MutationObserver(() => setEmpty(unit.dataset.adStatus === 'unfilled'))
    answer.observe(unit, { attributes: true, attributeFilter: ['data-ad-status'] })
    const near = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return
      near.disconnect()
      // Con un bloqueador el programa no carga. Si ya se fue de esta pantalla, no hay espacio que llenar.
      loadAds().then(() => { if (unit.isConnected) requestAd() }).catch(() => setEmpty(true))
    }, { rootMargin: '600px 0px' })
    near.observe(unit)
    return () => { answer.disconnect(); near.disconnect() }
  }, [])

  return (
    <li
      className="absolute top-0 left-0 bg-superficie"
      style={{ width: place.width, height: place.height, transform: `translate(${place.x}px, ${place.y}px)` }}
    >
      {empty
        ? (
          <div className="flex size-full flex-col items-center justify-center gap-4 p-4 text-center">
            <p className="text-suave">¿Buscas algo en especial?</p>
            <Link to="/buscar" className={buttonClass('ink')}>Ver categorías</Link>
          </div>
        )
        // Google solo admite dos etiquetas: "Anuncios" o "Enlaces patrocinados".
        : <p className="text-center text-xs text-suave" style={{ height: AD_LABEL, lineHeight: `${AD_LABEL}px` }}>Anuncios</p>}
      {/* La medida va escrita aquí porque Google la lee del propio espacio. */}
      <ins
        ref={ref}
        className={cx('adsbygoogle', empty && 'hidden!')}
        style={{ display: 'block', width: place.width, height: place.height - AD_LABEL }}
        data-ad-client={adClient}
        data-ad-slot={adSlot}
      />
    </li>
  )
}
