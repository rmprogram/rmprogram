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
  { id: 'fondos', name: 'Fondos de pantalla' },
  { id: 'paisajes', name: 'Paisajes' },
  { id: 'animales', name: 'Animales' },
  { id: 'ilustracion', name: 'Ilustración' },
  { id: 'arte', name: 'Arte' },
  { id: 'arquitectura', name: 'Arquitectura' },
  { id: 'jardines', name: 'Jardines' },
  { id: 'fiestas', name: 'Fiestas' },
  { id: 'bodas', name: 'Bodas' },
  { id: 'manualidades', name: 'Manualidades' },
  { id: 'autos', name: 'Autos' },
  { id: 'fantasia', name: 'Fantasía' },
]

/** Categorías de la prueba de 5 USD: las más buscadas, y pocas para que cada una se vea con contenido. */
export const TRIAL_CATEGORY_IDS: readonly string[] = [
  'unas', 'peinados', 'fondos', 'moda', 'decoracion', 'comida', 'tatuajes', 'postres',
]
