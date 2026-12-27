import { useMutation } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { Button, type ButtonVariant } from '../../components/Button.tsx'
import { Sheet } from '../../components/Sheet.tsx'

type ConfirmProps = {
  title: string
  action: string
  variant?: ButtonVariant
  run: () => Promise<unknown>
  onClose: () => void
  children: ReactNode
}

/** Pregunta antes de hacer algo que conviene pensar. Si falla, lo dice ahí mismo. */
export function Confirm({ title, action, variant = 'ink', run, onClose, children }: ConfirmProps) {
  const mutation = useMutation({ mutationFn: run, onSuccess: onClose })
  return (
    <Sheet title={title} onClose={onClose}>
      <div className="space-y-2 text-suave">{children}</div>
      {mutation.isError && <p role="alert" className="mt-3 text-peligro">{mutation.error.message}</p>}
      <div className="mt-6 flex flex-col gap-2 sm:flex-row-reverse">
        <Button variant={variant} size="lg" className="sm:flex-1" busy={mutation.isPending} onClick={() => mutation.mutate()}>
          {action}
        </Button>
        <Button size="lg" className="sm:flex-1" onClick={onClose}>Cancelar</Button>
      </div>
    </Sheet>
  )
}
