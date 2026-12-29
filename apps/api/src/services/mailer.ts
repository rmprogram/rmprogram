import { brand } from '@vizora/shared'
import type { Env } from '../env.ts'

/** `text` va siempre: es lo que se lee donde no se muestra el diseño. */
export type Mail = { to: string; subject: string; text: string; html?: string }
export interface Mailer { send(mail: Mail): Promise<void> }

/** En desarrollo siempre: el correo se lee en la consola. */
export const canSendMail = (env: Env): boolean => Boolean(env.BREVO_API_KEY) || env.NODE_ENV !== 'production'

/** Por Brevo si está configurado. Usa su API web porque Railway no deja salir SMTP en el plan Hobby. */
export function createMailer(env: Env, request: typeof fetch = fetch): Mailer {
  if (env.BREVO_API_KEY) {
    return {
      async send({ to, subject, text, html }) {
        const response = await request('https://api.brevo.com/v3/smtp/email', {
          method: 'POST',
          headers: { 'api-key': env.BREVO_API_KEY, 'content-type': 'application/json', accept: 'application/json' },
          body: JSON.stringify({
            sender: { name: brand.name, email: env.MAIL_FROM }, to: [{ email: to }], subject, textContent: text,
            ...(html && { htmlContent: html }),
          }),
          signal: AbortSignal.timeout(15_000),
        })
        if (response.ok) return
        // Solo el código: el mensaje de Brevo puede traer datos personales.
        const { code } = await response.json().catch(() => ({})) as { code?: unknown }
        throw new Error(`Brevo respondió ${response.status} ${typeof code === 'string' ? code.slice(0, 60) : ''}`.trim())
      },
    }
  }
  if (env.NODE_ENV === 'production') {
    return {
      // Sin destinatario ni texto: llevan datos personales y el enlace para cambiar la clave.
      async send({ subject }) {
        console.error(`No se envió "${subject}": no hay proveedor de correo configurado.`)
      },
    }
  }
  return {
    async send({ to, subject, text }) {
      console.log(`Correo para ${to}\nAsunto: ${subject}\n${text}`)
    },
  }
}
