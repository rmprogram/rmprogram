/** Único lugar donde viven el nombre, el color y el logo. */
export const brand = {
  name: 'Vizora',
  tagline: 'Ideas en imágenes',
  description: 'Descubre, guarda y descarga imágenes de cualquier tema, creadas con IA.',
  appId: 'app.vizora.mobile',
  aiNotice: 'Imágenes creadas con IA',
  colors: {
    accent: '#0F7A5C',
    accentDark: '#3CCB9B',
    ink: '#16161A',
    paper: '#FFFFFF',
  },
  /** Ruta pública del logo. Provisional hasta que llegue el definitivo. */
  logo: '/logo.svg',
} as const
