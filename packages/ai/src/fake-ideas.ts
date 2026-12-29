import { seeded } from './fake-art.ts'
import type { Idea, Shape } from './types.ts'

const SUBJECTS: Record<string, string[]> = {
  decoracion: ['Sala con sofá de lino', 'Dormitorio pequeño y cálido', 'Rincón de lectura', 'Cocina con madera clara', 'Baño con azulejos', 'Entrada con espejo redondo'],
  moda: ['Conjunto de lino', 'Abrigo largo', 'Vestido midi', 'Look con denim', 'Traje sastre', 'Tejido de punto'],
  unas: ['Manicura francesa', 'Uñas almendradas', 'Uñas con flores', 'Uñas cortas', 'Uñas con degradado', 'Uñas con líneas finas'],
  peinados: ['Trenza de lado', 'Moño bajo', 'Ondas suaves', 'Corte bob', 'Media coleta', 'Rizos definidos'],
  maquillaje: ['Maquillaje de día', 'Delineado gráfico', 'Labios mate', 'Piel luminosa', 'Sombras cálidas', 'Maquillaje de noche'],
  tatuajes: ['Tatuaje de línea fina', 'Tatuaje botánico', 'Tatuaje geométrico', 'Tatuaje de ave', 'Tatuaje minimalista', 'Tatuaje de luna'],
  comida: ['Tazón de verduras asadas', 'Pasta con albahaca', 'Desayuno con frutas', 'Tacos de pescado', 'Sopa de tomate', 'Pan artesanal'],
  postres: ['Pastel de chocolate', 'Tarta de limón', 'Galletas decoradas', 'Helado de pistacho', 'Panqueques con miel', 'Flan casero'],
  fondos: ['Fondo abstracto', 'Fondo con olas de color', 'Fondo de cielo', 'Fondo oscuro', 'Fondo con texturas', 'Fondo geométrico'],
  paisajes: ['Montañas con niebla', 'Playa tranquila', 'Bosque húmedo', 'Lago entre montañas', 'Desierto al atardecer', 'Campo de flores'],
  animales: ['Gato junto a la ventana', 'Perro en el campo', 'Colibrí en vuelo', 'Zorro en la nieve', 'Tortuga marina', 'Caballo al galope'],
  ilustracion: ['Ilustración de ciudad', 'Ilustración botánica', 'Ilustración de café', 'Ilustración infantil', 'Ilustración de biblioteca', 'Ilustración de viaje'],
  arte: ['Pintura abstracta', 'Bodegón moderno', 'Collage de papel', 'Acuarela suelta', 'Escultura de arcilla', 'Mosaico de formas'],
  arquitectura: ['Casa con patio', 'Fachada de ladrillo', 'Escalera curva', 'Cabaña de madera', 'Edificio con terrazas', 'Techo de cristal'],
  jardines: ['Jardín con sendero', 'Balcón con macetas', 'Huerto en casa', 'Jardín de suculentas', 'Pérgola con flores', 'Jardín japonés'],
  fiestas: ['Mesa de cumpleaños', 'Arco de globos', 'Fiesta al aire libre', 'Mesa de dulces', 'Guirnaldas de papel', 'Cena con velas'],
  bodas: ['Ramo de novia', 'Altar con flores', 'Mesa de boda', 'Pastel de bodas', 'Invitación de boda', 'Boda en la playa'],
  manualidades: ['Macramé para pared', 'Velas caseras', 'Tarjetas de papel', 'Cerámica pintada', 'Bordado de flores', 'Cesta tejida'],
  autos: ['Auto clásico', 'Auto deportivo', 'Camioneta en la montaña', 'Convertible en la costa', 'Interior de auto', 'Auto eléctrico'],
  bebidas: ['Té con perlas', 'Limonada rosada', 'Café helado', 'Batido de fresa', 'Jugos en botella', 'Smoothie verde'],
  flores: ['Ramo de girasoles', 'Tulipanes tejidos', 'Ramo con lazo', 'Margaritas en florero', 'Flores secas', 'Ramo de lavanda'],
  diseno: ['Afiche tipográfico', 'Etiqueta para frasco', 'Hoja de stickers', 'Menú ilustrado', 'Camiseta estampada', 'Sello redondo'],
  negocios: ['Barbería moderna', 'Cafetería pequeña', 'Carrito de comida', 'Puesto de jugos', 'Tienda de ropa', 'Florería de barrio'],
  motos: ['Scooter en la ciudad', 'Moto clásica', 'Moto deportiva', 'Moto en la montaña', 'Casco sobre el asiento', 'Garaje con moto'],
  viajes: ['Mochila lista', 'Callejón con faroles', 'Tren entre montañas', 'Mercado de especias', 'Cabaña sobre el agua', 'Mapa sobre la mesa'],
  joyeria: ['Anillos apilados', 'Collar de cuentas', 'Aretes de resina', 'Pulsera tejida', 'Reloj clásico', 'Bolso de mimbre'],
  zapatos: ['Zapatillas de lona', 'Botas de cuero', 'Sandalias trenzadas', 'Mocasines', 'Tacones bajos', 'Zuecos de madera'],
  ejercicio: ['Rutina de yoga', 'Correr en el parque', 'Pesas en casa', 'Bicicleta de montaña', 'Natación', 'Estiramiento'],
  escritorios: ['Escritorio de madera', 'Setup con luces', 'Rincón de estudio', 'Mesa para dibujar', 'Escritorio minimalista', 'Teclado de colores'],
  lectura: ['Pila de libros', 'Té y novela', 'Librería de barrio', 'Marcapáginas', 'Lectura en la cama', 'Club de lectura'],
  frases: ['Frase corta', 'Frase en la pared', 'Frase en papel', 'Frase bordada', 'Frase en neón', 'Frase en pizarra'],
  retro: ['Radio antigua', 'Cámara analógica', 'Tocadiscos', 'Televisor viejo', 'Máquina de escribir', 'Diner de los cincuenta'],
  espacio: ['Nebulosa', 'Planeta con anillos', 'Astronauta', 'Luna llena', 'Cometa', 'Estación espacial'],
  curiosidades: ['Miniatura en una nuez', 'Escalera imposible', 'Reloj derretido', 'Hongo que brilla', 'Casa diminuta', 'Mecanismo a la vista'],
  fantasia: ['Castillo entre nubes', 'Dragón dormido', 'Bosque encantado', 'Puerta a otro mundo', 'Isla flotante', 'Biblioteca mágica'],
}
const LOOKS = ['en tonos tierra', 'en verde y crema', 'con luz de mañana', 'en azul profundo', 'con acentos dorados', 'en tonos pastel', 'en blanco y negro', 'con colores vivos', 'de estilo minimalista', 'con luz cálida', 'de estilo rústico', 'con aire retro']
const SHAPES: Shape[] = ['portrait', 'portrait', 'portrait', 'square', 'landscape']

export function fakeIdeas(input: { category: { id: string; name: string }; count: number; topic?: string; avoid: string[] }): Idea[] {
  const topic = input.topic && input.topic.charAt(0).toUpperCase() + input.topic.slice(1)
  const subjects = topic ? [topic] : SUBJECTS[input.category.id] ?? [input.category.name]
  const used = new Set(input.avoid)
  const options = subjects.flatMap((s) => LOOKS.map((look) => ({ s, look, title: `${s} ${look}` })))
  const r = seeded(`${input.category.id}|${topic ?? ''}|${input.avoid.length}`)
  const order = options.map((o) => ({ o, k: r() })).sort((a, b) => a.k - b.k).map(({ o }) => o)
  const fresh = order.filter((o) => !used.has(o.title))
  return Array.from({ length: input.count }, (_, i) => {
    const o = fresh[i] ?? order[i % order.length]!
    const title = fresh[i] ? o.title : `${o.title} ${input.avoid.length + i + 1}`
    return {
      title,
      prompt: `${input.category.name}. ${title}. Fotografía editorial, composición limpia.`,
      description: `${title}. Una idea de ${input.category.name.toLowerCase()} para inspirarte.`,
      alt: `${title}, imagen de muestra`,
      tags: [...new Set([input.category.name.toLowerCase(), ...o.s.toLowerCase().split(' ').filter((w) => w.length > 3), ...o.look.split(' ').slice(-1)])],
      shape: SHAPES[Math.floor(r() * SHAPES.length)]!,
    }
  })
}
