import { isApp } from './platform.ts'

declare global {
  interface Window { adsbygoogle?: { push(unit: object): unknown } }
}

const meta = (name: string) => document.querySelector(`meta[name="${name}"]`)?.getAttribute('content') || ''

/*
 * El servidor pone estos datos en la página cuando están configurados. La app no los usa nunca:
 * Google no permite los anuncios de la web dentro de una app instalada.
 */
/** Cuenta de AdSense del dueño. Vacía si no hay anuncios. */
export const adClient = isApp ? '' : meta('google-adsense-account')
/** Bloque de anuncios. Vacío mientras Google revisa el sitio. */
export const adSlot = adClient && meta('vizora-anuncios')

let script: Promise<void> | undefined

/** Trae el programa de anuncios una sola vez, cuando el primero está por verse. */
export function loadAds(): Promise<void> {
  script ??= new Promise((resolve, reject) => {
    const tag = document.createElement('script')
    tag.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${adClient}`
    tag.async = true
    tag.crossOrigin = 'anonymous'
    tag.onload = () => resolve()
    tag.onerror = () => reject(new Error('Los anuncios no cargaron.'))
    document.head.append(tag)
  })
  return script
}

/** Pide un anuncio para el primer espacio vacío de la página. */
export function requestAd(): void {
  (window.adsbygoogle ??= [] as unknown[]).push({})
}
