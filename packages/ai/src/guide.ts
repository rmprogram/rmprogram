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
  /** La imagen puede llevar unas pocas palabras escritas. En las demás categorías, ninguna. */
  conTexto?: true
  /** Lo que está subiendo. Caduca: cambiar con cada informe. */
  tendencias?: string[]
}

/** Parte de las ideas que sale de tendencias. El resto es lo de siempre, que no pasa de moda. */
const TREND_SHARE = 0.2

export const GUIDES: Record<string, Guide> = {
  unas: {
    foto: 'Primer plano de una mano relajada, piel natural con poros y cutícula real. Cambia la escena: asomando de una manga tejida, con anillos, sosteniendo un vaso, una flor o un celular, sobre tela, o frente a un fondo liso de color.',
    temas: ['francesa fina en uña corta', 'almendradas en tono nude', 'flores pequeñas pintadas a mano', 'rojo cereza brillante', 'efecto perla', 'cortas para el trabajo', 'puntos y líneas minimalistas', 'degradado suave', 'uñas de verano con color', 'uñas de fiesta con brillo discreto', 'café y tonos otoñales', 'uñas de novia', 'remolinos azules y plateados', 'francesa de color en almendra larga', 'efecto ojo de gato', 'juego de uñas postizas ordenado sobre fondo claro'],
    tendencias: ['cuadros escoceses', 'brillo de hada en tonos pastel', 'metal cromado con aire grunge', 'verde musgo'],
  },
  peinados: {
    foto: 'De espaldas, de perfil o de tres cuartos, con cabellos sueltos y textura real. Luz de día, ropa sencilla, fondo de casa o calle.',
    temas: ['corte bob a la mandíbula', 'capas largas con movimiento', 'moño bajo pulido', 'rizos definidos naturales', 'trenza suelta', 'media coleta fácil', 'pelo corto con textura', 'flequillo abierto', 'peinado de invitada', 'mechas suaves color miel', 'trenzas africanas', 'peinado con pañuelo', 'corte de hombre con degradado bajo', 'flequillo con textura para hombre', 'corte recién hecho visto de atrás en la barbería'],
    tendencias: ['reflejos verde musgo', 'lazo o cinta a cuadros', 'broches con forma de pluma'],
  },
  fondos: {
    foto: 'Siempre vertical, para la pantalla de un celular. Zona superior tranquila para la hora, un solo motivo y pocos colores. Puede ser foto, textura o ilustración.',
    temas: ['negro con un detalle de luz', 'cielo al atardecer con grano de película', 'flores sobre fondo liso', 'textura de papel o lino', 'olas vistas desde arriba', 'noche con luna', 'formas suaves en tonos crema', 'hojas con sombra de ventana', 'montañas en capas', 'lluvia en el vidrio', 'nubes rosadas', 'estampado pequeño repetido'],
    tendencias: ['bosque húmedo con musgo', 'reflejos tornasol', 'cuadros escoceses'],
  },
  moda: {
    foto: 'Prendas dobladas vistas desde arriba sobre cemento o alfombra, o conjunto completo sobre una persona adulta encuadrada del cuello hacia abajo. Arrugas y caída de tela reales, sin logotipos.',
    temas: ['jean recto con camisa blanca', 'conjunto cómodo para la universidad', 'look de oficina sencillo', 'vestido de verano con sandalias', 'abrigo largo con tejido', 'conjunto de lino', 'ropa para un viaje', 'look para una cita', 'todo en tonos café', 'capas para el frío', 'falda larga con zapatillas', 'básicos para armar un clóset', 'jean ancho lavado', 'pantalón cargo', 'sudadera con medio cierre', 'camisetas básicas en tonos tierra apiladas', 'conjunto deportivo ordenado en el piso', 'gorras lisas apiladas'],
    tendencias: ['falda de lentejuelas de día', 'cartera de mostacillas', 'tartán en una sola prenda', 'ropa de montaña con prendas clásicas'],
  },
  decoracion: {
    foto: 'Habitación real y habitada, a la altura de los ojos, con luz de ventana. Mantas usadas, libros, sombras suaves y algo fuera de lugar. Paredes y muebles de distintos colores y estilos, no siempre madera y beige. Que quepa en una casa normal.',
    temas: ['dormitorio pequeño y cálido', 'sala con sofá claro y plantas', 'repisas de cocina ordenadas', 'escritorio en un rincón', 'baño chico con madera', 'recibidor con espejo', 'cuarto con luces suaves', 'pared con cuadros', 'balcón de departamento', 'rincón de lectura', 'mesa de comedor de diario', 'orden con canastos', 'escritorio de noche con luz cálida', 'sala con luz tenue y televisor', 'departamento chico con ventana a la ciudad'],
    tendencias: ['muebles lacados de color intenso', 'lámpara de vidrio soplado', 'lavabo de piedra', 'paredes de revoque crudo', 'toques de hotel en el dormitorio'],
  },
  comida: {
    foto: 'Plato casero recién servido, desde arriba o a 45 grados, con migas, vapor, salsa y bordes imperfectos. Luz natural de cocina, mesa real.',
    temas: ['cena rápida en un sartén', 'pasta cremosa', 'tacos caseros', 'tazón de arroz con verduras', 'pollo al horno con papas', 'sopa para días fríos', 'desayuno con huevos', 'ensalada completa', 'almuerzo para llevar', 'pan casero', 'arepas o tortillas rellenas', 'tabla para compartir', 'papas fritas recién hechas', 'brocheta de pollo crujiente', 'tacos dorados con caldo', 'sándwich con queso derretido', 'avena con fruta', 'barras de granola con chocolate'],
    tendencias: ['pizza con frijoles blancos', 'salsa verde de tomatillo', 'ensalada con pan pita crujiente', 'guiso de frijoles', 'bolitas de queso de yogur con hierbas'],
  },
  postres: {
    foto: 'Postre casero con un corte o mordida, miga a la vista, glaseado irregular y plato sencillo. Luz natural lateral.',
    temas: ['pastel de cumpleaños sencillo', 'pastel pequeño con flores', 'galletas con chocolate', 'cheesecake con fruta', 'brownies', 'rollos de canela', 'flan', 'tres leches en vaso', 'tarta de limón', 'cupcakes decorados', 'helado casero', 'pastel de chocolate húmedo', 'tazón de açaí con fruta', 'fresas con crema en vaso', 'galletas decoradas de temporada'],
    tendencias: ['postres con cítricos ácidos', 'pastel blanco con forma de cisne', 'decoración con brillo comestible suave'],
  },
  tatuajes: {
    foto: 'Tatuaje ya sanado sobre la piel de una persona adulta, con textura y vello natural, sin bordes digitales. O dibujo en tinta sobre papel, listo para llevar al tatuador.',
    temas: ['línea fina en el antebrazo', 'flor pequeña en el tobillo', 'luna y estrellas', 'mariposa delicada', 'rama con hojas', 'diseño geométrico', 'ola minimalista', 'ave en vuelo', 'mascota en línea simple', 'sol pequeño', 'diseño para la espalda', 'par de tatuajes que combinan'],
    tendencias: ['pluma', 'insectos y libélulas'],
  },
  maquillaje: {
    foto: 'Detalle de un ojo, labios o mejilla de una persona adulta, con poros, vello y textura visibles. Luz de ventana, sin retoque.',
    temas: ['maquillaje natural de día', 'delineado alado', 'labios rojos', 'piel luminosa', 'sombras café', 'maquillaje para fiesta', 'rubor alto', 'labios difuminados', 'maquillaje de novia', 'productos sobre el tocador', 'cremas y sueros sin etiqueta sobre piedra', 'rutina de cuidado de la piel en el lavabo'],
    tendencias: ['sombra que cambia de color', 'delineado cromado', 'ojos ahumados grunge', 'brillo de hada discreto'],
  },
  manualidades: {
    foto: 'Trabajo a medio hacer o recién terminado sobre una mesa usada, con manos, hilos, retazos o pegamento a la vista. Que se entienda cómo se hace.',
    temas: ['ideas de crochet', 'diario ilustrado', 'tablero de metas', 'tarjetas hechas a mano', 'velas en frascos', 'arcilla que seca al aire', 'bordado en camiseta', 'flores de papel', 'macramé', 'cajas recicladas', 'regalos caseros', 'adornos para el cuarto', 'conejo tejido a crochet', 'osito tejido', 'hoja de stickers con flores y lazos', 'página de recortes con papel rasgado'],
    tendencias: ['tarde de manualidades con amistades', 'álbum impreso con recortes'],
  },
  paisajes: {
    foto: 'Foto de viaje creíble, con neblina, viento o luz irregular y algo que dé escala. Colores naturales, nunca saturados.',
    temas: ['playa vacía al amanecer', 'camino entre montañas', 'bosque con neblina', 'lago tranquilo', 'pueblo costero', 'campo de flores', 'desierto al atardecer', 'cascada', 'carretera con lluvia', 'cielo estrellado'],
    tendencias: ['pantano y musgo', 'desvíos y pueblos poco conocidos'],
  },
  animales: {
    foto: 'Animal en un momento espontáneo, pelaje real y algo despeinado, a su altura, en casa o en su ambiente.',
    temas: ['gato durmiendo al sol', 'perro mojado en la playa', 'cachorro con manta', 'gato en la ventana', 'conejo en el pasto', 'aves en una rama', 'caballo con neblina', 'zorro en el bosque', 'tortuga marina', 'gatito curioso', 'gato con gorro tejido'],
    tendencias: ['cisnes', 'aves de plumaje vistoso'],
  },
  ilustracion: {
    foto: 'Se nota la mano: trazo irregular, textura de papel, tinta, gouache o lápiz. Paleta corta. Sin acabado digital brillante.',
    temas: ['cocina con ventana', 'plantas en tinta', 'calle con lluvia', 'gato entre libros', 'frutas en gouache', 'mercado de barrio', 'flores prensadas', 'escena de café', 'paisaje en pocas líneas', 'patrón de hojas', 'personaje original de estilo anime', 'pareja original en blanco y negro estilo manga', 'animalito tierno con sombrero', 'ciudad al atardecer como fondo de película animada'],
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
  bebidas: {
    foto: 'Vaso transparente con capas, hielo y gotas de frío, en la mano, en una barra, en la playa, en un picnic o frente a un fondo liso de color. Vasos lisos, sin marca.',
    temas: ['té con leche y perlas de tapioca', 'limonada rosada', 'café helado en capas', 'batido de fresa', 'jugos de colores en botellas', 'té verde batido con leche', 'granizado de frutas', 'smoothie verde', 'chocolate caliente', 'limonada con hierbabuena', 'frappé con crema', 'agua de frutas en jarra'],
    tendencias: ['soda con especias', 'bebidas con cítricos poco comunes', 'bebidas en frascos de boticario'],
  },
  flores: {
    foto: 'Ramo sostenido con una mano o flor hecha a mano en primer plano. Papel y cinta con pliegues reales, fibras e hilos visibles, luz suave.',
    temas: ['ramo de flores de limpiapipas', 'girasol tejido a crochet', 'tulipanes tejidos en maceta', 'ramo rosado con papel y lazo', 'ramo de girasoles', 'margaritas en un florero', 'ramo pequeño para regalar', 'ramo de lavanda', 'flores secas', 'rosas rojas con papel kraft', 'flor azul hecha a mano', 'canasta con tulipanes'],
    tendencias: ['ramo con helechos y musgo', 'lazos a cuadros en el ramo'],
  },
  negocios: {
    foto: 'Local pequeño real, limpio y ordenado, visto desde la entrada o desde el mostrador. Líneas rectas, luces encendidas, productos sin marca.',
    conTexto: true,
    temas: ['barbería con sillas negras y espejos', 'cafetería chica con barra de madera', 'carrito de comida con toldo', 'minimercado con estantes ordenados', 'puesto de jugos', 'tienda de ropa con percheros', 'cartel de vereda', 'salón de uñas', 'nevera de bebidas en una tienda', 'mostrador con vitrina', 'fachada de barrio con letrero', 'florería pequeña', 'empaques para llevar'],
    tendencias: ['local con mostrador lacado', 'local con muros de revoque crudo'],
  },
  diseno: {
    foto: 'Pieza terminada: afiche, etiqueta, empaque o estampado, plana o puesta sobre el objeto real. Pocos colores, buena jerarquía y espacio libre. Todo inventado.',
    conTexto: true,
    temas: ['afiche tipográfico de dos colores', 'frase corta escrita a mano', 'sello redondo para una cafetería', 'etiqueta para frasco', 'camiseta con estampado en la espalda', 'empaque de barras de colores', 'afiche con degradado en 3D', 'menú ilustrado', 'hoja de stickers', 'vaso con ilustración', 'afiche de comida con fondo de color', 'paleta de colores con texturas'],
    tendencias: ['letras gruesas y redondas', 'collage de recortes analógicos'],
  },
  motos: {
    foto: 'Moto sin marca ni insignias, en una calle, garaje, playa, carretera o mirador. Cambia el ángulo (de lado, de frente, de atrás, detalle), el tipo de moto y su color. Foto de celular bien hecha, con reflejos y algo de polvo.',
    temas: ['scooter negra en la ciudad', 'deportiva azul en el estacionamiento', 'clásica restaurada', 'doble propósito en camino de tierra', 'moto en un mirador', 'casco sobre el asiento', 'detalle del tablero', 'moto de noche con luces de ciudad', 'garaje ordenado', 'scooter blanca frente a una pared'],
  },
  autos: {
    foto: 'Auto sin marca ni insignias en un lugar real, con polvo, reflejos y luz de atardecer.',
    temas: ['clásico restaurado', 'camioneta en la montaña', 'convertible en la costa', 'interior con cuero gastado', 'furgoneta para viajar', 'auto bajo la lluvia', 'taller con herramientas', 'ruta al atardecer', 'deportivo japonés de los noventa sin insignias', 'camioneta doble cabina en la nieve', 'auto imaginario con su plano técnico'],
  },
  fantasia: {
    foto: 'Escena con aire de cine o de libro ilustrado, luz con dirección clara y texturas creíbles. Un solo punto de interés.',
    temas: ['bosque encantado', 'castillo entre nubes', 'biblioteca mágica', 'puerta a otro mundo', 'dragón dormido', 'pueblo de hadas', 'faro en el cielo', 'jardín nocturno que brilla', 'templo hecho de bloques', 'portal de piedra con raíces', 'isla de bloques con cascada', 'glorieta entre árboles violetas'],
    tendencias: ['hadas y brillo suave', 'pociones y frascos de vidrio', 'reina cisne'],
  },
}

const textRule = (guide: Guide) => (guide.conTexto
  ? 'Puede llevar de una a cinco palabras en español, bien escritas y entre comillas en "prompt". Palabras comunes, nunca el nombre de un negocio que exista.'
  : 'Sin texto escrito dentro de la imagen.')

/** Categorías que no son fotos: ahí solo cambian los colores. */
const DRAWN = new Set(['fondos', 'ilustracion', 'arte', 'diseno', 'fantasia'])
/** Sin esto GPT lleva todo a madera, beige y luz de ventana, y la galería se ve igual de arriba abajo. */
const LIGHT = ['mañana nublada, luz fría y pareja', 'sol directo de mediodía con sombras marcadas', 'flash directo de celular, de noche', 'anochecer azul con lámparas encendidas', 'interior con luz blanca y limpia', 'contraluz suave', 'sombra fresca al aire libre', 'luces de colores de la ciudad, de noche', 'luz de ventana lateral', 'atardecer dorado']
const COLOR = ['blanco limpio', 'colores vivos que contrastan', 'tonos pastel', 'negro y tonos oscuros', 'azules y verdes fríos', 'rosas y rojos', 'un solo color en todo', 'neutros claros', 'amarillos y naranjas alegres', 'madera y tonos tierra']

export type Brief = { foto: string; texto: string; temas: string[]; ambientes: string[] }

/**
 * Lo que se le pasa a GPT: cómo se fotografía, y un tema y un ambiente por idea.
 * Recuerda los temas ya dados: ninguno vuelve hasta que salgan todos los de su categoría.
 */
export function createBriefer(random: () => number = Math.random) {
  const decks = new Map<string, Record<'temas' | 'tendencias', string[]>>()
  const shuffle = (list: string[]) =>
    list.map((item) => ({ item, k: random() })).sort((a, b) => a.k - b.k).map(({ item }) => item)
  const cycle = (list: string[], count: number) => {
    const mixed = shuffle(list)
    return Array.from({ length: count }, (_, i) => mixed[i % mixed.length]!)
  }

  return (categoryId: string, count: number): Brief | undefined => {
    if (!Object.hasOwn(GUIDES, categoryId)) return undefined
    const guide = GUIDES[categoryId]!
    const deck = decks.get(categoryId) ?? { temas: [], tendencias: [] }
    decks.set(categoryId, deck)
    const temas: string[] = []
    const draw = (kind: 'temas' | 'tendencias') => {
      if (!deck[kind].length) deck[kind] = shuffle((guide[kind] ?? []).filter((t) => !temas.includes(t)))
      return deck[kind].pop()
    }
    for (let i = 0; i < count; i++) {
      const tema = (random() < TREND_SHARE ? draw('tendencias') : undefined) ?? draw('temas') ?? draw('tendencias')
      if (tema) temas.push(tema)
    }
    const colors = cycle(COLOR, count)
    const ambientes = DRAWN.has(categoryId) ? colors : cycle(LIGHT, count).map((light, i) => `${light}; ${colors[i]}`)
    return { foto: guide.foto, texto: textRule(guide), temas, ambientes }
  }
}
