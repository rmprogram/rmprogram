import { brand } from '@vizora/shared'

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }

/** Sirve igual para HTML y para XML. */
export const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (c) => ENTITIES[c]!)

export type PageMeta = {
  title: string
  description: string
  url: string
  image: { url: string; width: number; height: number; type: string; alt: string }
  /** De aquí los lee la web (`lib/ads.ts`), y con la cuenta Google comprueba que el sitio es del dueño. */
  ads: { client: string; slot: string }
}

/** Pone en la web compilada el título y las etiquetas con las que un chat arma la vista previa. */
export function withMeta(index: string, { title, description, url, image, ads }: PageMeta): string {
  const meta = (attribute: 'name' | 'property', key: string, value: string | number) =>
    `<meta ${attribute}="${key}" content="${escapeHtml(String(value))}" />`
  const tags = [
    `<title>${escapeHtml(title)}</title>`,
    meta('name', 'description', description),
    `<link rel="canonical" href="${escapeHtml(url)}" />`,
    meta('property', 'og:type', 'website'),
    meta('property', 'og:site_name', brand.name),
    meta('property', 'og:locale', 'es_LA'),
    meta('property', 'og:title', title.replace(` | ${brand.name}`, '')),
    meta('property', 'og:description', description),
    meta('property', 'og:url', url),
    meta('property', 'og:image', image.url),
    meta('property', 'og:image:type', image.type),
    meta('property', 'og:image:width', image.width),
    meta('property', 'og:image:height', image.height),
    meta('property', 'og:image:alt', image.alt),
    meta('name', 'twitter:card', 'summary_large_image'),
    meta('name', 'twitter:title', title.replace(` | ${brand.name}`, '')),
    meta('name', 'twitter:description', description),
    meta('name', 'twitter:image', image.url),
    meta('name', 'twitter:image:alt', image.alt),
    ...(ads.client ? [meta('name', 'google-adsense-account', ads.client)] : []),
    ...(ads.slot ? [meta('name', 'vizora-anuncios', ads.slot)] : []),
  ].join('\n    ')

  return index
    .replace(/[ \t]*<title>[\s\S]*?<\/title>\r?\n?/, '')
    .replace(/[ \t]*<meta\s+name="description"[^>]*>\r?\n?/, '')
    // Con una función, un "$&" en un título se queda tal cual.
    .replace('<!--META-->', () => tags)
}
