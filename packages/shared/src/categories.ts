export type CategorySeed = { id: string; name: string }

export const CATEGORIES: readonly CategorySeed[] = [
  { id: 'decoracion', name: 'Decoración' },
  { id: 'moda', name: 'Moda' },
  { id: 'unas', name: 'Uñas' },
  { id: 'peinados', name: 'Peinados' },
  { id: 'maquillaje', name: 'Maquillaje' },
  { id: 'tatuajes', name: 'Tatuajes' },
  { id: 'comida', name: 'Comida' },
  { id: 'postres', name: 'Postres' },
  { id: 'bebidas', name: 'Bebidas' },
  { id: 'fondos', name: 'Fondos de pantalla' },
  { id: 'paisajes', name: 'Paisajes' },
  { id: 'animales', name: 'Animales' },
  { id: 'ilustracion', name: 'Ilustración' },
  { id: 'arte', name: 'Arte' },
  { id: 'arquitectura', name: 'Arquitectura' },
  { id: 'jardines', name: 'Jardines' },
  { id: 'flores', name: 'Flores y ramos' },
  { id: 'fiestas', name: 'Fiestas' },
  { id: 'bodas', name: 'Bodas' },
  { id: 'manualidades', name: 'Manualidades' },
  { id: 'diseno', name: 'Diseño gráfico' },
  { id: 'negocios', name: 'Negocios y locales' },
  { id: 'autos', name: 'Autos' },
  { id: 'motos', name: 'Motos' },
  { id: 'fantasia', name: 'Fantasía' },
  { id: 'viajes', name: 'Viajes' },
  { id: 'joyeria', name: 'Joyería y accesorios' },
  { id: 'zapatos', name: 'Zapatos' },
  { id: 'ejercicio', name: 'Ejercicio' },
  { id: 'escritorios', name: 'Escritorios' },
  { id: 'lectura', name: 'Libros y lectura' },
  { id: 'frases', name: 'Frases' },
  { id: 'retro', name: 'Retro' },
  { id: 'espacio', name: 'Espacio' },
  { id: 'curiosidades', name: 'Cosas curiosas' },
]

/** Categorías de la prueba de 5 USD: las más buscadas y las que eligió el dueño, unas 24 imágenes en cada una. */
export const TRIAL_CATEGORY_IDS: readonly string[] = [
  'unas', 'peinados', 'fondos', 'moda', 'decoracion', 'comida', 'bebidas', 'flores', 'negocios', 'motos',
]
