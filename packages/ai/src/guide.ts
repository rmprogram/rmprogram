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
  /** Se ven productos con marca: el bot la inventa. */
  marca?: true
  /** Lo que está subiendo. Caduca: cambiar con cada informe. */
  tendencias?: string[]
}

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
    foto: 'Prendas dobladas vistas desde arriba sobre cemento o alfombra, o conjunto completo sobre una persona adulta encuadrada del cuello hacia abajo. Arrugas y caída de tela reales.',
    marca: true,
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
    foto: 'Vaso transparente con capas, hielo y gotas de frío, en la mano, en una barra, en la playa, en un picnic o frente a un fondo liso de color. Vasos lisos o con un logo inventado.',
    marca: true,
    temas: ['té con leche y perlas de tapioca', 'limonada rosada', 'café helado en capas', 'batido de fresa', 'jugos de colores en botellas', 'té verde batido con leche', 'granizado de frutas', 'smoothie verde', 'chocolate caliente', 'limonada con hierbabuena', 'frappé con crema', 'agua de frutas en jarra'],
    tendencias: ['soda con especias', 'bebidas con cítricos poco comunes', 'bebidas en frascos de boticario'],
  },
  flores: {
    foto: 'Ramo sostenido con una mano o flor hecha a mano en primer plano. Papel y cinta con pliegues reales, fibras e hilos visibles, luz suave.',
    temas: ['ramo de flores de limpiapipas', 'girasol tejido a crochet', 'tulipanes tejidos en maceta', 'ramo rosado con papel y lazo', 'ramo de girasoles', 'margaritas en un florero', 'ramo pequeño para regalar', 'ramo de lavanda', 'flores secas', 'rosas rojas con papel kraft', 'flor azul hecha a mano', 'canasta con tulipanes'],
    tendencias: ['ramo con helechos y musgo', 'lazos a cuadros en el ramo'],
  },
  negocios: {
    foto: 'Local pequeño real, limpio y ordenado, visto desde la entrada o desde el mostrador. Líneas rectas, luces encendidas, productos y letreros de marcas inventadas.',
    conTexto: true,
    marca: true,
    temas: ['barbería con sillas negras y espejos', 'cafetería chica con barra de madera', 'carrito de comida con toldo', 'minimercado con estantes ordenados', 'puesto de jugos', 'tienda de ropa con percheros', 'cartel de vereda', 'salón de uñas', 'nevera de bebidas en una tienda', 'mostrador con vitrina', 'fachada de barrio con letrero', 'florería pequeña', 'empaques para llevar'],
    tendencias: ['local con mostrador lacado', 'local con muros de revoque crudo'],
  },
  diseno: {
    foto: 'Pieza terminada: afiche, etiqueta, empaque o estampado, plana o puesta sobre el objeto real. Pocos colores, buena jerarquía y espacio libre. Todo inventado.',
    conTexto: true,
    marca: true,
    temas: ['afiche tipográfico de dos colores', 'frase corta escrita a mano', 'sello redondo para una cafetería', 'etiqueta para frasco', 'camiseta con estampado en la espalda', 'empaque de barras de colores', 'afiche con degradado en 3D', 'menú ilustrado', 'hoja de stickers', 'vaso con ilustración', 'afiche de comida con fondo de color', 'paleta de colores con texturas'],
    tendencias: ['letras gruesas y redondas', 'collage de recortes analógicos'],
  },
  motos: {
    foto: 'Moto de una marca inventada, con su emblema en el tanque, en una calle, garaje, playa, carretera o mirador. Cambia el ángulo (de lado, de frente, de atrás, detalle), el tipo de moto y su color. Foto de celular bien hecha, con reflejos y algo de polvo.',
    marca: true,
    temas: ['scooter negra en la ciudad', 'deportiva azul en el estacionamiento', 'clásica restaurada', 'doble propósito en camino de tierra', 'moto en un mirador', 'casco sobre el asiento', 'detalle del tablero', 'moto de noche con luces de ciudad', 'garaje ordenado', 'scooter blanca frente a una pared'],
  },
  autos: {
    foto: 'Auto de una marca inventada, con su propio emblema y una parrilla que no existe, en un lugar real, con polvo, reflejos y luz de atardecer.',
    marca: true,
    temas: ['clásico restaurado', 'camioneta en la montaña', 'convertible en la costa', 'interior con cuero gastado', 'furgoneta para viajar', 'auto bajo la lluvia', 'taller con herramientas', 'ruta al atardecer', 'deportivo japonés de los noventa', 'camioneta doble cabina en la nieve', 'auto imaginario con su plano técnico'],
  },
  fantasia: {
    foto: 'Escena con aire de cine o de libro ilustrado, luz con dirección clara y texturas creíbles. Un solo punto de interés.',
    temas: ['bosque encantado', 'castillo entre nubes', 'biblioteca mágica', 'puerta a otro mundo', 'dragón dormido', 'pueblo de hadas', 'faro en el cielo', 'jardín nocturno que brilla', 'templo hecho de bloques', 'portal de piedra con raíces', 'isla de bloques con cascada', 'glorieta entre árboles violetas'],
    tendencias: ['hadas y brillo suave', 'pociones y frascos de vidrio', 'reina cisne'],
  },
  viajes: {
    foto: 'Foto de viaje tomada con celular o cámara compacta: a media calle, desde una ventana o con el equipaje a la vista. Gente de paso y de espaldas. Lugares inventados, sin monumentos famosos ni letreros de ciudades.',
    temas: ['maleta de mano ordenada', 'callejón con faroles', 'tren entre montañas', 'mercado de especias', 'cabaña sobre el agua', 'desayuno con vista', 'mapa y libreta sobre la mesa', 'pueblo blanco junto al mar', 'carpa bajo las estrellas', 'ferry al amanecer', 'ruta en casa rodante', 'ventana de avión sobre nubes', 'hostal con patio', 'puente colgante en la selva'],
    tendencias: ['viaje lento en tren nocturno', 'pueblos poco conocidos'],
  },
  joyeria: {
    foto: 'Pieza en primer plano, puesta sobre una persona adulta o apoyada en piedra, tela, madera o vidrio. Metal con reflejos y pequeñas marcas de uso.',
    marca: true,
    temas: ['anillos finos apilados', 'collar de cuentas de colores', 'aretes grandes de resina', 'pulsera tejida', 'reloj clásico con correa de cuero', 'cadena gruesa con dije', 'perlas irregulares', 'lentes de sol de los setenta', 'bolso de mimbre', 'cinturón ancho', 'pañuelo de seda estampado', 'joyero con cajones', 'piercings delicados en la oreja', 'broche antiguo en un abrigo'],
    tendencias: ['cartera de mostacillas', 'dijes de recuerdos en una cadena'],
  },
  zapatos: {
    foto: 'Par de zapatos de una marca inventada, puestos o apoyados en el suelo, visto de lado, desde arriba o en un paso. Cuero con pliegues, cordones reales y algo de polvo.',
    marca: true,
    temas: ['zapatillas blancas de lona', 'botas de cuero hasta la rodilla', 'sandalias trenzadas', 'mocasines con medias', 'tacones bajos de color', 'zuecos de madera', 'botas de montaña con barro', 'alpargatas de verano', 'zapatillas gruesas de colores', 'zapatos de baile', 'balerinas con cinta', 'estante con zapatos ordenados', 'botas de lluvia en un charco'],
    tendencias: ['balerina deportiva', 'botín de encaje'],
  },
  ejercicio: {
    foto: 'Persona adulta en movimiento o equipo recién usado, con sudor, tiza o pasto a la vista. Cuerpos variados, ropa lisa o de una marca inventada, luz del lugar.',
    marca: true,
    temas: ['yoga en la terraza', 'correr en un puente', 'pesas en casa', 'bicicleta de montaña', 'nado en aguas abiertas', 'estiramiento en el piso', 'cancha de barrio al atardecer', 'escalada en roca', 'boxeo con vendas', 'patines en la rambla', 'botella y toalla en un banco', 'baile en el estudio', 'remo al amanecer', 'cuerda para saltar'],
    tendencias: ['caminata con mochila', 'pilates con equipo de madera'],
  },
  escritorios: {
    foto: 'Escritorio en uso, desde arriba, de frente o de lado: cables, notas, una taza a medias. Pantallas con formas abstractas, sin programas ni logotipos.',
    temas: ['rincón de estudio en un cuarto pequeño', 'escritorio con luces de colores', 'mesa para dibujar', 'teclado mecánico de tonos pastel', 'escritorio de pie', 'dos pantallas con plantas', 'mesa de costura', 'escritorio en un armario', 'estudio de música en casa', 'tablero con herramientas', 'escritorio oscuro de madera', 'banco de electrónica', 'mesa compartida junto a la ventana'],
    tendencias: ['escritorio de colores vivos', 'lámpara de los setenta'],
  },
  lectura: {
    foto: 'Libros leídos, con lomos marcados y hojas dobladas. Portadas lisas o con dibujos abstractos, sin títulos legibles. Un lugar concreto y vivido.',
    temas: ['pila de libros junto a la cama', 'librería de barrio', 'lectura en el tren', 'marcapáginas hechos a mano', 'estantería por colores', 'libro abierto en el pasto', 'club de lectura en una cocina', 'escalera de biblioteca', 'libros viejos en un puesto', 'manta, lámpara y novela', 'libro ilustrado abierto', 'apuntes con resaltador', 'hamaca con un libro'],
    tendencias: ['rincón de lectura bajo la escalera', 'cuadernos de lectura decorados'],
  },
  frases: {
    foto: 'Frase corta e inventada, muy legible, hecha con una técnica concreta: tinta, bordado, tiza, papel recortado, azulejo o luz de neón. Una sola frase, con aire alrededor.',
    conTexto: true,
    temas: ['frase de ánimo para el lunes', 'frase sobre descansar', 'frase bordada en tela', 'frase en neón sobre ladrillo', 'frase con letras recortadas', 'frase en una pizarra de café', 'frase sobre la amistad', 'frase pintada en azulejos', 'frase graciosa para la cocina', 'frase en una nota pegada', 'frase sobre empezar de nuevo', 'frase escrita en la arena', 'frase con flores alrededor'],
    tendencias: ['letras gordas de los setenta', 'letra de cuaderno escolar'],
  },
  retro: {
    foto: 'Objeto o lugar de otra época, con grano, color algo lavado y desgaste real. Sin marcas ni aparatos reconocibles por su fabricante.',
    temas: ['tocadiscos con discos apilados', 'cámara analógica y rollos', 'cocina de los cincuenta', 'máquina de escribir', 'televisor con antena', 'cabina de teléfono', 'sala de juegos con luces', 'pista de patinaje de los setenta', 'motel con letrero de luz', 'radio de madera', 'casetes de colores', 'autocine al anochecer', 'cuarto de adolescente de los noventa', 'fotos instantáneas en la pared'],
    tendencias: ['futuro imaginado en los sesenta', 'computadora vieja color crema'],
  },
  espacio: {
    foto: 'Imagen del cosmos con escala y profundidad: polvo, gas, cráteres y sombra dura. Foto de telescopio, maqueta o ilustración pintada; nunca brillo de plástico.',
    temas: ['nebulosa en tonos cobre', 'planeta con anillos visto de cerca', 'astronauta en un campo de flores', 'luna entre ramas', 'cometa sobre el desierto', 'estación espacial por dentro', 'mapa antiguo de constelaciones', 'invernadero en Marte', 'eclipse sobre el mar', 'galaxia en acuarela', 'telescopio en una azotea', 'huellas en polvo gris', 'planeta de hielo', 'sistema solar de papel'],
    tendencias: ['afiche de viajes a otros planetas', 'meteoritos y minerales'],
  },
  curiosidades: {
    foto: 'Algo que hace detenerse y mirar dos veces, mostrado con claridad y luz limpia. Puede ser real y raro, una miniatura, un truco óptico o un objeto imposible bien construido.',
    temas: ['miniatura dentro de una nuez', 'escalera imposible', 'hongos que brillan', 'casa diminuta en una taza', 'mecanismo de reloj a la vista', 'fruta cortada como mosaico', 'nube dentro de una habitación', 'objetos ordenados por color', 'pueblo dentro de una maleta', 'sombra que cuenta otra cosa', 'burbuja congelada', 'arena vista al microscopio', 'mueble con forma de animal', 'laberinto visto desde arriba', 'ciudad de lápices'],
    tendencias: ['mundos en miniatura', 'cosas que se ordenan solas'],
  },
}

const BRAND_RULE = 'Cuando el ambiente dice "con marca inventada", el producto o el letrero lleva una a la vista: invéntale un nombre de una sola palabra que no exista ni suene a una conocida, escrito entre comillas en "prompt", y un emblema simple y propio. Distinta en cada idea. En las demás ideas, producto liso.'

function textRule(guide?: Guide): string {
  const rules = [
    guide?.conTexto && 'Puede llevar de una a cinco palabras en español, bien escritas y entre comillas en "prompt". Palabras comunes, nunca el nombre de un negocio que exista.',
    guide?.marca && BRAND_RULE,
    guide?.marca && !guide.conTexto && 'Fuera de eso, sin texto escrito.',
  ].filter(Boolean)
  return rules.join(' ') || 'Sin texto escrito dentro de la imagen.'
}

/** Categorías que no son fotos: ahí solo cambian los colores. */
const DRAWN = new Set(['fondos', 'ilustracion', 'arte', 'diseno', 'fantasia', 'frases', 'espacio'])
/** Sin esto GPT lleva todo a madera, beige y luz de ventana, y la galería se ve igual de arriba abajo. */
const LIGHT = ['mañana nublada, luz fría y pareja', 'sol directo de mediodía con sombras marcadas', 'luz de estudio suave y clara', 'anochecer azul con lámparas encendidas', 'interior con luz blanca y limpia', 'contraluz suave', 'sombra fresca al aire libre', 'mañana clara de verano', 'luz de ventana lateral', 'atardecer dorado']
const COLOR = ['blanco limpio', 'colores vivos que contrastan', 'tonos pastel', 'fondo oscuro con el motivo bien iluminado', 'azules y verdes fríos', 'rosas y rojos', 'un solo color en todo', 'neutros claros', 'amarillos y naranjas alegres', 'madera y tonos tierra']

/** Puntos de partida al azar para lo que el bot inventa: un lugar o una materia, y una época o estilo. */
const PLACES = ['mercado flotante', 'azotea', 'faro', 'invernadero', 'lavandería', 'muelle de pescadores', 'teleférico', 'cancha de barrio', 'desierto de sal', 'tienda de discos', 'vagón restaurante', 'observatorio', 'glaciar', 'playa de piedras', 'feria de pueblo', 'cine viejo', 'panadería de madrugada', 'selva', 'taller mecánico', 'jardín botánico', 'viñedo', 'estación de esquí', 'puerto de contenedores', 'casa en un árbol', 'mercado de pulgas', 'submarino', 'circo', 'granja', 'cueva', 'plaza con palomas']
const THINGS = ['cobre', 'vidrio de color', 'mimbre', 'papel plegado', 'terciopelo', 'azulejo pintado', 'conchas', 'madera quemada', 'neón', 'corcho', 'semillas', 'resina', 'cuero gastado', 'cera', 'plumas', 'hielo', 'espejos', 'cuerda', 'metal oxidado', 'tiza', 'lana gruesa', 'botones', 'arena', 'cinta', 'piedra volcánica', 'especias', 'burbujas', 'papel periódico', 'mosaico', 'humo']
const STYLES = ['años veinte', 'años setenta', 'años noventa', 'art déco', 'andino', 'japonés', 'mediterráneo', 'punk', 'barroco', 'nórdico', 'tropical', 'gótico', 'náutico', 'medieval', 'marroquí', 'caribeño', 'futurista', 'campesino', 'industrial', 'bohemio', 'africano', 'mexicano', 'circense', 'deportivo', 'surrealista', 'años cincuenta', 'victoriano', 'vaquero', 'de la India', 'pixelado']

/** Una de cada tantas entradas de la guía es una tendencia. */
const TREND_EVERY = 5

/** Los temas de la guía en un orden fijo, con las tendencias intercaladas. */
function ordered({ temas, tendencias = [] }: Guide): string[] {
  const trends = [...tendencias]
  return [...temas.flatMap((tema, i) => ((i + 1) % (TREND_EVERY - 1) === 0 && trends.length ? [tema, trends.shift()!] : [tema])), ...trends]
}

export type Brief = { foto?: string; texto: string; temas: string[]; ambientes: string[] }

/**
 * Lo que se le pasa a GPT: cómo se fotografía, y un tema y un ambiente por idea.
 * Un tema sale de la guía y el siguiente lo inventa el bot. `made` dice cuántas imágenes hay
 * en la categoría: con eso sabe por dónde va en la guía sin guardar nada, y ningún tema vuelve.
 */
export function createBriefer(random: () => number = Math.random) {
  const cycle = (list: string[], count: number) => {
    const mixed = list.map((item) => ({ item, k: random() })).sort((a, b) => a.k - b.k).map(({ item }) => item)
    return Array.from({ length: count }, (_, i) => mixed[i % mixed.length]!)
  }

  return (categoryId: string, count: number, made = 0): Brief => {
    const guide = Object.hasOwn(GUIDES, categoryId) ? GUIDES[categoryId] : undefined
    const list = guide ? ordered(guide) : []
    const sparks = cycle([...PLACES, ...THINGS], count)
    const styles = cycle(STYLES, count)
    const temas = Array.from({ length: count }, (_, i) => {
      const turn = made + i
      return (turn % 2 === 0 ? list[turn / 2] : undefined) ?? `libre: ${sparks[i]}, ${styles[i]}`
    })
    const colors = cycle(COLOR, count)
    const looks = DRAWN.has(categoryId) ? colors : cycle(LIGHT, count).map((light, i) => `${light}; ${colors[i]}`)
    const ambientes = looks.map((look, i) => (guide?.marca && i % 2 === 0 ? `${look}; con marca inventada` : look))
    return { ...(guide && { foto: guide.foto }), texto: textRule(guide), temas, ambientes }
  }
}
