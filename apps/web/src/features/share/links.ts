/** Ruta de la imagen dentro de un enlace recibido por la app. Lo demás se ignora. */
export function imagePath(link: string): string | null {
  try {
    const { protocol, pathname } = new URL(link)
    const id = /^\/i\/([A-Za-z0-9_-]{1,40})\/?$/.exec(pathname)?.[1]
    return protocol === 'https:' && id ? `/i/${id}` : null
  } catch {
    return null
  }
}

/** Messenger solo recibe un enlace en el teléfono. En computadora se abre la bandeja para pegarlo. */
export function messengerLink(url: string, userAgent: string): string {
  return /Android|iPhone|iPad/.test(userAgent)
    ? `fb-messenger://share/?link=${encodeURIComponent(url)}`
    : 'https://www.facebook.com/messages/'
}

export function socialLinks(title: string, url: string): { name: string; href: string }[] {
  const link = encodeURIComponent(url)
  return [
    { name: 'WhatsApp', href: `https://wa.me/?text=${encodeURIComponent(`${title} ${url}`)}` },
    { name: 'Facebook', href: `https://www.facebook.com/sharer/sharer.php?u=${link}` },
    { name: 'X', href: `https://twitter.com/intent/tweet?text=${encodeURIComponent(title)}&url=${link}` },
  ]
}
