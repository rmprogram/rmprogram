import { cx } from './cx.ts'

/** Pestaña de texto con línea negra debajo de la activa. Más marcada en el celular. */
export const tabClass = (active: boolean) => cx(
  'relative flex h-11 items-center px-2.5 text-base font-semibold whitespace-nowrap outline-offset-[-3px] md:font-medium',
  'after:absolute after:inset-x-2.5 after:bottom-1 after:h-[3px] after:rounded-full after:transition-colors after:duration-150 md:after:bottom-1.5 md:after:h-0.5',
  active ? 'after:bg-texto' : 'hover:after:bg-superficie-3',
)
