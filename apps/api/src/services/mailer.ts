import type { Env } from '../env.ts'

export type Mail = { to: string; subject: string; text: string }
export interface Mailer { send(mail: Mail): Promise<void> }

/** En desarrollo el correo se lee en la consola. En producción aún no hay proveedor. */
export function createMailer(env: Env): Mailer {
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
