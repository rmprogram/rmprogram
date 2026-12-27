import { useState } from 'react'
import { Sheet } from '../../components/Sheet.tsx'
import { mediaUrl } from '../../lib/platform.ts'
import { authPrompt, type AuthPrompt } from './auth-prompt.ts'
import { AuthForm } from './AuthForm.tsx'

/** Registro encima de lo que la persona estaba mirando. Al terminar sigue ahí, con lo pendiente hecho. */
export function AuthSheet({ prompt }: { prompt: AuthPrompt }) {
  const [mode, setMode] = useState(prompt.mode)
  const { image } = prompt
  const close = () => authPrompt.set(null)

  return (
    <Sheet title={mode === 'entrar' ? prompt.title.replace('Crea', 'Entra en') : prompt.title} onClose={close}>
      {image && (
        <div className="mb-5 flex items-center gap-3 rounded-2xl bg-superficie p-2">
          <img
            src={mediaUrl(image.src.w320)}
            alt=""
            className="size-16 shrink-0 rounded-xl object-cover"
            style={{ backgroundColor: image.color }}
          />
          <p className="line-clamp-2 pr-2 leading-snug font-semibold">{image.title}</p>
        </div>
      )}
      <AuthForm
        mode={mode}
        onMode={setMode}
        image={image}
        onDone={() => {
          close()
          prompt.then?.()
        }}
      />
    </Sheet>
  )
}
