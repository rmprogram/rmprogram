import { normalizeText } from './text.ts'

/** Marcas que no se confunden con otra palabra. Se buscan enteras, sin mayúsculas ni acentos. */
const BRANDS = [
  // Motos y autos
  'yamaha', 'kawasaki', 'suzuki', 'ducati', 'harley davidson', 'vespa', 'bajaj', 'ktm', 'triumph', 'aprilia', 'royal enfield', 'husqvarna',
  'toyota', 'nissan', 'mazda', 'mitsubishi', 'subaru', 'hyundai', 'kia', 'chevrolet', 'ford', 'volkswagen', 'bmw', 'audi', 'mercedes benz',
  'porsche', 'ferrari', 'lamborghini', 'maserati', 'bugatti', 'tesla', 'jeep', 'land rover', 'range rover', 'renault', 'peugeot', 'citroen', 'volvo', 'lexus',
  // Ropa, zapatos y accesorios
  'nike', 'adidas', 'reebok', 'new balance', 'under armour', 'skechers', 'crocs', 'balenciaga', 'gucci', 'prada', 'louis vuitton', 'chanel',
  'dior', 'versace', 'burberry', 'hermes birkin', 'zara', 'shein', 'levis', 'supreme', 'the north face', 'lacoste', 'tommy hilfiger',
  'calvin klein', 'ralph lauren', 'dr martens', 'birkenstock', 'rolex', 'casio', 'cartier', 'pandora', 'swarovski', 'ray ban',
  // Bebidas, comida y locales
  'coca cola', 'pepsi', 'starbucks', 'red bull', 'mcdonalds', 'burger king', 'kfc', 'nutella', 'oreo', 'nescafe', 'heineken',
  // Tecnología, juguetes y personajes
  'iphone', 'macbook', 'samsung', 'playstation', 'xbox', 'nintendo', 'instagram', 'tiktok', 'whatsapp', 'pinterest', 'polaroid', 'lego', 'barbie',
  'disney', 'pixar', 'marvel', 'pokemon', 'pikachu', 'hello kitty', 'minecraft', 'harry potter', 'star wars', 'ghibli', 'snoopy',
]
/** Las que también son palabras comunes: solo cuentan si el texto habla de lo que venden. */
const AMBIGUOUS: [brand: string, about: string][] = [
  ['honda', 'motos?|motocicletas?|scooters?|autos?|carros?|coches?|motor|tanque|casco'],
  ['jaguar|seat|dodge|ram|mini cooper', 'autos?|carros?|coches?|camionetas?|motor'],
  ['puma|vans|converse|fila|guess|gap', 'zapatillas?|zapatos?|ropa|camisetas?|buzos?|gorras?|bolsos?'],
  ['apple', 'pantallas?|computadoras?|laptops?|telefonos?|celulares?|relojes?'],
]

const whole = (words: string) => `(?:^| )(${words})(?= |$)`
const CLEAR = new RegExp(whole(BRANDS.map(plain).join('|')))
const UNCLEAR = AMBIGUOUS.map(([brand, about]) => [new RegExp(whole(brand)), new RegExp(whole(about))] as const)

function plain(text: string): string {
  return normalizeText(text.replace(/['’]/g, ''))
}

/** La primera marca real que nombra un texto. El bot inventa las suyas y nunca usa las que existen. */
export function realBrand(text: string): string | undefined {
  const words = plain(text)
  return CLEAR.exec(words)?.[1]
    ?? UNCLEAR.flatMap(([brand, about]) => (about.test(words) ? brand.exec(words)?.[1] ?? [] : []))[0]
}
