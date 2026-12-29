import { brand } from '@vizora/shared'
import type { Env } from '../env.ts'

/** `text` va siempre: es lo que se lee donde no se muestra el diseño. */
export type Mail = { to: string; subject: string; text: string; html?: string }
export interface Mailer { send(mail: Mail): Promise<void> }

/** En desarrollo siempre: el correo se lee en la consola. */
export const canSendMail = (env: Env): boolean => Boolean(env.BREVO_API_KEY) || env.NODE_ENV !== 'production'

async function brevo(env: Env, request: typeof fetch, path: string, body?: unknown): Promise<void> {
  const response = await request(`https://api.brevo.com/v3/smtp/${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'api-key': env.BREVO_API_KEY, accept: 'application/json', ...(body !== undefined && { 'content-type': 'application/json' }) },
    ...(body !== undefined && { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(15_000),
  })
  if (response.ok) return
  // Solo el código: el mensaje de Brevo puede traer datos personales.
  const { code } = await response.json().catch(() => ({})) as { code?: unknown }
  throw new Error(`Brevo respondió ${response.status} ${typeof code === 'string' ? code.slice(0, 60) : ''}`.trim())
}

/** Brevo apaga las claves que pasan 90 días sin uso. Esta consulta la usa sin enviar nada. */
export async function useMailKey(env: Env, request: typeof fetch = fetch): Promise<void> {
  if (env.BREVO_API_KEY) await brevo(env, request, 'statistics/aggregatedReport?days=1')
}

/** Por Brevo si está configurado. Usa su API web porque Railway no deja salir SMTP en el plan Hobby. */
export function createMailer(env: Env, request: typeof fetch = fetch): Mailer {
  if (env.BREVO_API_KEY) {
    return {
      async send({ to, subject, text, html }) {
        await brevo(env, request, 'email', {
          sender: { name: brand.name, email: env.MAIL_FROM }, to: [{ email: to }], subject, textContent: text,
          ...(html && { htmlContent: html }),
        })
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
