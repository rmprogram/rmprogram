/** Único lugar donde viven el nombre, el color y el logo. */
export const brand = {
  name: 'Vizora',
  tagline: 'Ideas en imágenes',
  description: 'Descubre, guarda y descarga imágenes de cualquier tema, creadas con IA.',
  appId: 'app.vizora.mobile',
  aiNotice: 'Imágenes creadas con IA',
  colors: {
    /** Azul del logo. Solo para el logo y el botón principal de cada pantalla. */
    accent: '#0059E3',
    /** Marco del foco sobre fondo oscuro, donde el azul del logo no se ve. */
    accentDark: '#8AB4FF',
    ink: '#111111',
    paper: '#FFFFFF',
  },
  /** Ruta pública del logo. */
  logo: '/logo.svg',
  /** El mismo logo en PNG para los correos: Gmail no muestra SVG. */
  logoMail: '/logo-correo.png',
} as const
