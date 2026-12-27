import { brand } from '@vizora/shared'

const { accent, accentDark, ink, paper } = brand.colors

/** Pasa los colores de la marca a variables CSS. El resto de la paleta sale de estas cuatro. */
export function applyBrand(): void {
  const { style } = document.documentElement
  style.setProperty('--marca-acento', accent)
  style.setProperty('--marca-acento-oscuro', accentDark)
  style.setProperty('--marca-tinta', ink)
  style.setProperty('--marca-papel', paper)
  // Color de la barra del navegador en el celular.
  for (const [scheme, color] of [['light', paper], ['dark', ink]] as const) {
    const meta = document.createElement('meta')
    meta.name = 'theme-color'
    meta.media = `(prefers-color-scheme: ${scheme})`
    meta.content = color
    document.head.append(meta)
  }
}
