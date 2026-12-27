import { LinkIcon } from '../../components/icons.ts'
import { buttonClass, Button } from '../../components/Button.tsx'
import { Sheet } from '../../components/Sheet.tsx'
import { toast } from '../../components/toast-store.ts'
import { socialLinks } from './links.ts'

type Props = { title: string; url: string; onShared: () => void; onClose: () => void }

/** Para navegadores sin menú de compartir propio. */
export function ShareSheet({ title, url, onShared, onClose }: Props) {
  const done = () => { onShared(); onClose() }
  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
    } catch {
      // La hoja sigue abierta: el enlace queda a la vista para copiarlo a mano.
      toast('No pudimos copiar. Selecciona el enlace.', { tone: 'error' })
      return
    }
    done()
    toast('Enlace copiado')
  }

  return (
    <Sheet title="Compartir" onClose={onClose}>
      <div className="grid gap-2">
        <Button variant="ink" size="lg" onClick={() => void copy()}>
          <LinkIcon aria-hidden className="size-5" />Copiar enlace
        </Button>
        {socialLinks(title, url).map(({ name, href }) => (
          <a key={name} href={href} target="_blank" rel="noopener noreferrer" onClick={done} className={buttonClass('soft', 'lg')}>
            {name}
          </a>
        ))}
      </div>
      <p className="mt-4 text-sm break-all text-suave select-all">{url}</p>
    </Sheet>
  )
}
