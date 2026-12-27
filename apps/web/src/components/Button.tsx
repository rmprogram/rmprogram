import { LoaderCircle } from 'lucide-react'
import type { ComponentProps } from 'react'
import { cx } from './cx.ts'

export type ButtonVariant = 'primary' | 'ink' | 'soft' | 'ghost' | 'danger'
export type ButtonSize = 'md' | 'lg' | 'icon'

const base = 'inline-flex shrink-0 select-none items-center justify-center gap-2 rounded-xl font-semibold whitespace-nowrap '
  + 'transition-[background-color,color,transform] duration-150 active:scale-[0.98] '
  + 'disabled:active:scale-100 aria-disabled:active:scale-100'

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-acento text-sobre-acento hover:bg-[color-mix(in_oklab,var(--acento)_88%,var(--texto))]',
  ink: 'bg-texto text-fondo hover:bg-[color-mix(in_oklab,var(--texto)_86%,var(--fondo))]',
  soft: 'bg-superficie text-texto hover:bg-superficie-2',
  ghost: 'text-texto hover:bg-superficie',
  danger: 'bg-peligro text-sobre-peligro hover:bg-[color-mix(in_oklab,var(--peligro)_88%,var(--texto))]',
}
const sizes: Record<ButtonSize, string> = {
  md: 'h-11 px-4 text-[15px]',
  lg: 'h-12 px-5 text-base',
  icon: 'size-11',
}

/** Las mismas clases para enlaces que se ven como botón. */
export function buttonClass(variant: ButtonVariant = 'soft', size: ButtonSize = 'md', extra?: string): string {
  return cx(base, variants[variant], sizes[size], extra)
}

export type ButtonProps = ComponentProps<'button'> & {
  variant?: ButtonVariant
  size?: ButtonSize
  /** Muestra que está trabajando y evita otro toque. */
  busy?: boolean
}

export function Button({ variant, size, busy, className, children, disabled, onClick, type = 'button', ...rest }: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonClass(variant, size, cx((disabled || busy) && 'opacity-60', className))}
      disabled={disabled}
      // Con `disabled` se perdería el foco en plena espera.
      aria-disabled={busy || undefined}
      onClick={busy ? (event) => event.preventDefault() : onClick}
      {...rest}
    >
      {busy && <LoaderCircle aria-hidden className="size-5 animate-spin" />}
      {!(busy && size === 'icon') && children}
    </button>
  )
}
