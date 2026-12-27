import { Eye, EyeOff } from 'lucide-react'
import { useId, useState, type ComponentProps } from 'react'
import { cx } from './cx.ts'

type FieldProps = Omit<ComponentProps<'input'>, 'id'> & { label: string; error?: string; hint?: string }

const input = 'h-12 w-full rounded-xl border bg-fondo px-4 text-base outline-offset-0 placeholder:text-suave'

export function Field({ label, error, hint, className, type, ...rest }: FieldProps) {
  const id = useId()
  const [visible, setVisible] = useState(false)
  const secret = type === 'password'
  const note = error ?? hint
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">{label}</label>
      <div className="relative">
        <input
          id={id}
          type={secret && visible ? 'text' : type}
          className={cx(input, error ? 'border-peligro' : 'border-borde-campo', secret && 'pr-12')}
          aria-invalid={error ? true : undefined}
          aria-describedby={note ? `${id}-nota` : undefined}
          {...rest}
        />
        {secret && (
          <button
            type="button"
            onClick={() => setVisible(!visible)}
            aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            className="absolute inset-y-0 right-0.5 grid w-11 place-items-center rounded-xl text-suave hover:text-texto"
          >
            {visible ? <EyeOff aria-hidden className="size-5" /> : <Eye aria-hidden className="size-5" />}
          </button>
        )}
      </div>
      {note && <p id={`${id}-nota`} className={cx('mt-1.5 text-sm', error ? 'text-peligro' : 'text-suave')}>{note}</p>}
    </div>
  )
}
