import { useMutation } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '../../components/Button.tsx'
import { Field } from '../../components/Field.tsx'
import { Sheet } from '../../components/Sheet.tsx'
import { toast } from '../../components/toast-store.ts'
import { auth } from './auth-client.ts'
import { afterSignOut } from './session.ts'

export function DeleteAccountSheet({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [missing, setMissing] = useState(false)
  const remove = useMutation({
    mutationFn: async () => {
      await auth.deleteAccount(password)
      await afterSignOut()
    },
    onSuccess: () => { onClose(); toast('Borramos tu cuenta y tus datos'); void navigate('/') },
  })
  const submit = (event: FormEvent) => {
    event.preventDefault()
    setMissing(!password)
    if (password && !remove.isPending) remove.mutate()
  }

  return (
    <Sheet title="¿Borrar tu cuenta?" onClose={onClose}>
      <p className="mb-5 text-suave">Se borran para siempre tu correo, tus favoritos, tus temas y lo que miraste. No se puede deshacer.</p>
      <form noValidate onSubmit={submit} className="flex flex-col gap-4">
        <Field
          label="Tu contraseña" type="password" autoComplete="current-password"
          value={password} onChange={(event) => setPassword(event.target.value)}
          error={missing && !password ? 'Escribe tu contraseña para confirmar.' : undefined}
        />
        {remove.isError && <p role="alert" className="text-peligro">{remove.error.message}</p>}
        <div className="mt-1 flex gap-2">
          <Button size="lg" className="flex-1" onClick={onClose}>Cancelar</Button>
          <Button type="submit" variant="danger" size="lg" className="flex-1" busy={remove.isPending}>Borrar cuenta</Button>
        </div>
      </form>
    </Sheet>
  )
}
