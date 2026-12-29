import { brand } from '@vizora/shared'
import type { Mail } from './mailer.ts'

const escape = (text: string) => text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

type Layout = { webUrl: string; preview: string; title: string; body: string; action: { label: string; link: string }; note: string }

/** Tablas y estilos en cada etiqueta: es lo que respetan Gmail y Outlook. Solo carga el logo. */
function layout({ webUrl, preview, title, body, action, note }: Layout): string {
  const { accent, ink, paper } = brand.colors
  const link = escape(action.link)
  const font = "font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif"
  const small = `margin:0;${font};font-size:13px;line-height:20px;color:#6B6B6B`
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<meta name="color-scheme" content="light">
<title>${escape(title)}</title>
</head>
<body style="margin:0;padding:0;background:#F4F4F4">
<div style="display:none;max-height:0;overflow:hidden">${escape(preview)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F4F4F4">
<tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:460px;background:${paper};border-radius:24px">
<tr><td style="padding:36px 32px 32px">
<img src="${escape(webUrl + brand.logoMail)}" width="48" height="48" alt="${brand.name}" style="display:block;border:0;${font};font-size:13px;line-height:48px;font-weight:700;color:${accent}">
<h1 style="margin:24px 0 8px;${font};font-size:26px;line-height:32px;font-weight:700;color:${ink}">${escape(title)}</h1>
<p style="margin:0 0 24px;${font};font-size:16px;line-height:24px;color:#444444">${escape(body)}</p>
<table role="presentation" cellpadding="0" cellspacing="0"><tr><td bgcolor="${accent}" style="border-radius:16px">
<a href="${link}" style="display:inline-block;padding:14px 26px;${font};font-size:16px;font-weight:600;color:${paper};text-decoration:none">${escape(action.label)}</a>
</td></tr></table>
<p style="${small};padding-top:24px">${escape(note)}</p>
<p style="${small};padding-top:20px">¿No abre el botón? Copia este enlace:<br><a href="${link}" style="color:#6B6B6B;word-break:break-all">${link}</a></p>
</td></tr>
</table>
<p style="${small};padding-top:20px">${brand.name} · ${brand.tagline}</p>
</td></tr>
</table>
</body>
</html>`
}

export function resetMail({ webUrl, link }: { webUrl: string; link: string }): Required<Omit<Mail, 'to'>> {
  const body = 'Toca el botón para poner una contraseña nueva. El enlace dura una hora y sirve una sola vez.'
  const note = 'Si no lo pediste, ignora este correo. Tu contraseña sigue siendo la misma.'
  return {
    subject: `Cambia tu contraseña de ${brand.name}`,
    text: `Entra aquí para poner una contraseña nueva. El enlace dura una hora y sirve una sola vez.\n\n${link}\n\n${note}`,
    html: layout({
      webUrl, title: 'Cambia tu contraseña', preview: 'El enlace dura una hora.', body, note,
      action: { label: 'Cambiar contraseña', link },
    }),
  }
}
