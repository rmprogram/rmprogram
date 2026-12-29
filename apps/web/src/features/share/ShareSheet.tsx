import type { ImageDetail } from '@vizora/shared'
import { useState } from 'react'
import { Button } from '../../components/Button.tsx'
import { cx } from '../../components/cx.ts'
import { FacebookLogo, LinkIcon, MessengerLogo, WhatsappLogo, XLogo, type Icon } from '../../components/icons.ts'
import { Sheet } from '../../components/Sheet.tsx'
import { toast } from '../../components/toast-store.ts'
import { absoluteUrl, mediaUrl } from '../../lib/platform.ts'
import { messengerLink, socialLinks } from './links.ts'
import { hasSystemShare, shareImage } from './share.ts'

type Props = { image: ImageDetail; anchor?: Element | null; onShared: () => void; onClose: () => void }

/** Los colores son los de cada red, para reconocerlas de un vistazo. */
const LOOKS: Record<string, { icon: Icon; look: string; size?: string }> = {
  WhatsApp: { icon: WhatsappLogo, look: 'bg-[#25d366] text-[#fff]' },
  // Este ícono ya es el círculo completo con la letra recortada: se agranda hasta el borde.
  Facebook: { icon: FacebookLogo, look: 'bg-[#fff] text-[#1877f2]', size: 'size-[4.5rem] shrink-0' },
  X: { icon: XLogo, look: 'bg-[#000] text-[#fff]', size: 'size-7' },
}

export function ShareSheet({ image, anchor, onShared, onClose }: Props) {
  const [problem, setProblem] = useState('')
  const url = absoluteUrl(image.shareUrl)
  const done = () => { onShared(); onClose() }

  async function copy(then?: () => void) {
    try {
      await navigator.clipboard.writeText(url)
    } catch {
      return setProblem('No pudimos copiar. Mantén presionado el enlace para copiarlo.')
    }
    then?.()
    done()
    toast(then ? 'Enlace copiado. Si no aparece en Messenger, pégalo ahí.' : 'Enlace copiado')
  }

  async function more() {
    try {
      if (await shareImage(image) !== 'cancelled') done()
    } catch {
      setProblem('No pudimos compartir. Prueba otra opción.')
    }
  }

  return (
    <Sheet title="Compartir" center anchor={anchor} onClose={onClose}>
      <ul className="-mx-2 grid grid-cols-5">
        <li>
          <button type="button" className={OPTION} onClick={() => void copy()}>
            <Circle icon={LinkIcon} look="bg-superficie-2 text-texto" />Copiar enlace
          </button>
        </li>
        {socialLinks(image.title, url).flatMap(({ name, href }) => [
          <li key={name}>
            <a href={href} target="_blank" rel="noopener noreferrer" className={OPTION} onClick={done}>
              <Circle {...LOOKS[name]!} filled={name !== 'WhatsApp'} />{name}
            </a>
          </li>,
          name === 'WhatsApp' && (
            <li key="Messenger">
              <button type="button" className={OPTION} onClick={() => void copy(() => window.open(messengerLink(url, navigator.userAgent), '_blank', 'noopener'))}>
                <Circle icon={MessengerLogo} look="bg-[#fff] text-[#0a7cff]" filled />Messenger
              </button>
            </li>
          ),
        ])}
      </ul>
      <div className="mt-5 flex items-center gap-3 border-t border-linea pt-4">
        <img src={mediaUrl(image.src.w320)} alt="" className="size-14 shrink-0 rounded-xl object-cover" style={{ backgroundColor: image.color }} />
        <div className="min-w-0">
          <p className="truncate font-semibold">{image.title}</p>
          <p className="text-sm break-all text-suave select-all">{url}</p>
        </div>
      </div>
      {problem && <p role="alert" className="mt-3 text-[15px] font-medium text-peligro">{problem}</p>}
      {hasSystemShare() && <Button size="lg" className="mt-4 w-full" onClick={() => void more()}>Otras apps</Button>}
    </Sheet>
  )
}

const OPTION = 'group flex w-full flex-col items-center gap-2 rounded-2xl py-2 text-center text-xs leading-tight font-medium'

function Circle({ icon: Glyph, look, size = 'size-8', filled }: { icon: Icon; look: string; size?: string; filled?: boolean }) {
  return (
    <span aria-hidden className={cx('flex size-14 items-center justify-center overflow-hidden rounded-full ring-1 ring-linea transition-transform duration-150 group-hover:scale-105 group-active:scale-95', look)}>
      <Glyph className={size} weight={filled ? 'fill' : undefined} />
    </span>
  )
}
