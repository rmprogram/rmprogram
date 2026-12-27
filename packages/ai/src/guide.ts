/**
 * Qué crear en cada categoría y cómo se fotografía.
 * Sale de lo que la gente busca y guarda en galerías de inspiración (datos publicados, no imágenes copiadas)
 * y se revisa cada temporada. Fuentes y fecha en docs/guia-de-contenido.md.
 */
export type Guide = {
  /** Cómo se ve una buena imagen de esta categoría. */
  foto: string
  /** Lo que se busca todo el año. */
  temas: string[]
  /** Lo que está subiendo. Caduca: cambiar con cada informe. */
  tendencias?: string[]
}

/** Parte de las ideas que sale de tendencias. El resto es lo de siempre, que no pasa de moda. */
const TREND_SHARE = 0.2

export const GUIDES: Record<string, Guide> = {
  unas: {
    foto: 'Primer plano de una mano relajada, piel natural con poros y cutícula real, luz de ventana. Fondo sencillo: tela, taza, libro o abrigo.',
    temas: ['francesa fina en uña corta', 'almendradas en tono nude', 'flores pequeñas pintadas a mano', 'rojo cereza brillante', 'efecto perla', 'cortas para el trabajo', 'puntos y líneas minimalistas', 'degradado suave', 'uñas de verano con color', 'uñas de fiesta con brillo discreto', 'café y tonos otoñales', 'uñas de novia'],
    tendencias: ['cuadros escoceses', 'brillo de hada en tonos pastel', 'metal cromado con aire grunge', 'verde musgo'],
  },
  peinados: {
    foto: 'De espaldas, de perfil o de tres cuartos, con cabellos sueltos y textura real. Luz de día, ropa sencilla, fondo de casa o calle.',
    temas: ['corte bob a la mandíbula', 'capas largas con movimiento', 'moño bajo pulido', 'rizos definidos naturales', 'trenza suelta', 'media coleta fácil', 'pelo corto con textura', 'flequillo abierto', 'peinado de invitada', 'mechas suaves color miel', 'trenzas africanas', 'peinado con pañuelo'],
    tendencias: ['reflejos verde musgo', 'lazo o cinta a cuadros', 'broches con forma de pluma'],
  },
  fondos: {
    foto: 'Siempre vertical, para la pantalla de un celular. Zona superior tranquila para la hora, un solo motivo y pocos colores. Puede ser foto, textura o ilustración.',
    temas: ['negro con un detalle de luz', 'cielo al atardecer con grano de película', 'flores sobre fondo liso', 'textura de papel o lino', 'olas vistas desde arriba', 'noche con luna', 'formas suaves en tonos crema', 'hojas con sombra de ventana', 'montañas en capas', 'lluvia en el vidrio', 'nubes rosadas', 'estampado pequeño repetido'],
    tendencias: ['bosque húmedo con musgo', 'reflejos tornasol', 'cuadros escoceses'],
  },
  moda: {
    foto: 'Conjunto completo sobre una persona adulta caminando o frente a un espejo, sin que la cara sea lo importante, o prendas ordenadas sobre la cama. Arrugas y caída de tela reales, calle o cuarto normal.',
    temas: ['jean recto con camisa blanca', 'conjunto cómodo para la universidad', 'look de oficina sencillo', 'vestido de verano con sandalias', 'abrigo largo con tejido', 'conjunto de lino', 'ropa para un viaje', 'look para una cita', 'todo en tonos café', 'capas para el frío', 'falda larga con zapatillas', 'básicos para armar un clóset'],
    tendencias: ['falda de lentejuelas de día', 'cartera de mostacillas', 'tartán en una sola prenda', 'ropa de montaña con prendas clásicas'],
  },
  decoracion: {
    foto: 'Habitación real y habitada, a la altura de los ojos, con luz de ventana. Mantas usadas, libros, sombras suaves y algo fuera de lugar. Que quepa en una casa normal.',
    temas: ['dormitorio pequeño y cálido', 'sala con sofá claro y plantas', 'repisas de cocina ordenadas', 'escritorio en un rincón', 'baño chico con madera', 'recibidor con espejo', 'cuarto con luces suaves', 'pared con cuadros', 'balcón de departamento', 'rincón de lectura', 'mesa de comedor de diario', 'orden con canastos'],
    tendencias: ['muebles lacados de color intenso', 'lámpara de vidrio soplado', 'lavabo de piedra', 'paredes de revoque crudo', 'toques de hotel en el dormitorio'],
  },
  comida: {
    foto: 'Plato casero recién servido, desde arriba o a 45 grados, con migas, vapor, salsa y bordes imperfectos. Luz natural de cocina, mesa real.',
    temas: ['cena rápida en un sartén', 'pasta cremosa', 'tacos caseros', 'tazón de arroz con verduras', 'pollo al horno con papas', 'sopa para días fríos', 'desayuno con huevos', 'ensalada completa', 'almuerzo para llevar', 'pan casero', 'arepas o tortillas rellenas', 'tabla para compartir'],
    tendencias: ['pizza con frijoles blancos', 'salsa verde de tomatillo', 'ensalada con pan pita crujiente', 'guiso de frijoles', 'bolitas de queso de yogur con hierbas'],
  },
  postres: {
    foto: 'Postre casero con un corte o mordida, miga a la vista, glaseado irregular y plato sencillo. Luz natural lateral.',
    temas: ['pastel de cumpleaños sencillo', 'pastel pequeño con flores', 'galletas con chocolate', 'cheesecake con fruta', 'brownies', 'rollos de canela', 'flan', 'tres leches en vaso', 'tarta de limón', 'cupcakes decorados', 'helado casero', 'pastel de chocolate húmedo'],
    tendencias: ['postres con cítricos ácidos', 'pastel blanco con forma de cisne', 'decoración con brillo comestible suave'],
  },
  tatuajes: {
    foto: 'Tatuaje ya sanado sobre la piel de una persona adulta, con textura y vello natural, sin bordes digitales. O dibujo en tinta sobre papel, listo para llevar al tatuador.',
    temas: ['línea fina en el antebrazo', 'flor pequeña en el tobillo', 'luna y estrellas', 'mariposa delicada', 'rama con hojas', 'diseño geométrico', 'ola minimalista', 'ave en vuelo', 'mascota en línea simple', 'sol pequeño', 'diseño para la espalda', 'par de tatuajes que combinan'],
    tendencias: ['pluma', 'insectos y libélulas'],
  },
  maquillaje: {
    foto: 'Detalle de un ojo, labios o mejilla de una persona adulta, con poros, vello y textura visibles. Luz de ventana, sin retoque.',
    temas: ['maquillaje natural de día', 'delineado alado', 'labios rojos', 'piel luminosa', 'sombras café', 'maquillaje para fiesta', 'rubor alto', 'labios difuminados', 'maquillaje de novia', 'productos sobre el tocador'],
    tendencias: ['sombra que cambia de color', 'delineado cromado', 'ojos ahumados grunge', 'brillo de hada discreto'],
  },
  manualidades: {
    foto: 'Trabajo a medio hacer o recién terminado sobre una mesa usada, con manos, hilos, retazos o pegamento a la vista. Que se entienda cómo se hace.',
    temas: ['ideas de crochet', 'diario ilustrado', 'tablero de metas', 'tarjetas hechas a mano', 'velas en frascos', 'arcilla que seca al aire', 'bordado en camiseta', 'flores de papel', 'macramé', 'cajas recicladas', 'regalos caseros', 'adornos para el cuarto'],
    tendencias: ['tarde de manualidades con amistades', 'álbum impreso con recortes'],
  },
  paisajes: {
    foto: 'Foto de viaje creíble, con neblina, viento o luz irregular y algo que dé escala. Colores naturales, nunca saturados.',
    temas: ['playa vacía al amanecer', 'camino entre montañas', 'bosque con neblina', 'lago tranquilo', 'pueblo costero', 'campo de flores', 'desierto al atardecer', 'cascada', 'carretera con lluvia', 'cielo estrellado'],
    tendencias: ['pantano y musgo', 'desvíos y pueblos poco conocidos'],
  },
  animales: {
    foto: 'Animal en un momento espontáneo, pelaje real y algo despeinado, a su altura, en casa o en su ambiente.',
    temas: ['gato durmiendo al sol', 'perro mojado en la playa', 'cachorro con manta', 'gato en la ventana', 'conejo en el pasto', 'aves en una rama', 'caballo con neblina', 'zorro en el bosque', 'tortuga marina', 'gatito curioso'],
    tendencias: ['cisnes', 'aves de plumaje vistoso'],
  },
  ilustracion: {
    foto: 'Se nota la mano: trazo irregular, textura de papel, tinta, gouache o lápiz. Paleta corta. Sin acabado digital brillante.',
    temas: ['cocina con ventana', 'plantas en tinta', 'calle con lluvia', 'gato entre libros', 'frutas en gouache', 'mercado de barrio', 'flores prensadas', 'escena de café', 'paisaje en pocas líneas', 'patrón de hojas'],
  },
  arte: {
    foto: 'Obra vista como objeto: grosor de la pintura, tela, bordes, sombra sobre la pared del taller.',
    temas: ['pintura abstracta en tonos tierra', 'acuarela suelta', 'bodegón', 'collage de papel', 'cerámica esmaltada', 'retrato de línea continua', 'cuadro con textura', 'grabado en tinta', 'pintura fácil para empezar'],
  },
  arquitectura: {
    foto: 'Foto a nivel de la calle, líneas rectas, hora dorada o cielo nublado, materiales con desgaste.',
    temas: ['casa pequeña moderna', 'patio interior', 'cabaña de madera', 'fachada con plantas', 'escalera de piedra', 'casa de campo', 'terraza con pérgola', 'casa colonial de color', 'ventanales al bosque'],
    tendencias: ['muros con pátina', 'revoque crudo y piedra'],
  },
  jardines: {
    foto: 'Jardín vivido, con tierra, hojas caídas y herramientas. Luz de mañana.',
    temas: ['balcón con macetas', 'huerto en cajones', 'jardín pequeño con sendero', 'plantas de interior', 'suculentas', 'patio con luces', 'jardín vertical', 'flores para mariposas', 'rincón con banco'],
    tendencias: ['jardín de musgo y helechos'],
  },
  fiestas: {
    foto: 'Mesa o rincón listo para la fiesta, con velas ya encendidas, servilletas movidas y luz cálida real.',
    temas: ['cumpleaños en casa', 'arco de globos sencillo', 'mesa de dulces', 'picnic', 'cena con velas', 'fiesta en el patio', 'decoración de papel', 'baby shower', 'noche de juegos'],
    tendencias: ['fiesta blanca con cisnes', 'pijamada de personas adultas', 'noche de pasatiempos sin pantallas'],
  },
  bodas: {
    foto: 'Detalle de boda real: flores algo abiertas, tela con caída, luz de tarde. Personas de espaldas o solo sus manos.',
    temas: ['ramo de flores silvestres', 'mesa con velas', 'boda en el jardín', 'pastel sencillo', 'invitaciones', 'altar con flores', 'boda en la playa', 'vestido de líneas simples', 'boda civil pequeña'],
    tendencias: ['boda en el bosque con musgo', 'detalles de cisne y plumas'],
  },
  autos: {
    foto: 'Auto sin marca ni insignias en un lugar real, con polvo, reflejos y luz de atardecer.',
    temas: ['clásico restaurado', 'camioneta en la montaña', 'convertible en la costa', 'interior con cuero gastado', 'furgoneta para viajar', 'auto bajo la lluvia', 'taller con herramientas', 'ruta al atardecer'],
  },
  fantasia: {
    foto: 'Escena con aire de cine o de libro ilustrado, luz con dirección clara y texturas creíbles. Un solo punto de interés.',
    temas: ['bosque encantado', 'castillo entre nubes', 'biblioteca mágica', 'puerta a otro mundo', 'dragón dormido', 'pueblo de hadas', 'faro en el cielo', 'jardín nocturno que brilla'],
    tendencias: ['hadas y brillo suave', 'pociones y frascos de vidrio', 'reina cisne'],
  },
}

/** Lo que se le pasa a GPT: cómo se fotografía y un tema distinto por idea. */
export function briefFor(
  categoryId: string, count: number, random: () => number = Math.random,
): { foto: string; temas: string[] } | undefined {
  const guide = GUIDES[categoryId]
  if (!guide) return undefined
  const shuffle = (list: string[]) =>
    list.map((item) => ({ item, k: random() })).sort((a, b) => a.k - b.k).map(({ item }) => item)
  const steady = shuffle(guide.temas)
  const rising = shuffle(guide.tendencias ?? [])
  const temas = Array.from({ length: count }, () =>
    (random() < TREND_SHARE ? rising.pop() : undefined) ?? steady.pop() ?? rising.pop())
  return { foto: guide.foto, temas: temas.filter((t) => t !== undefined) }
}
