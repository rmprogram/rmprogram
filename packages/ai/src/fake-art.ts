import sharp from 'sharp'
import { SHAPE_SIZE, type Shape } from './types.ts'

/** Generador pseudoaleatorio con semilla: el mismo texto da siempre el mismo dibujo. */
export function seeded(text: string): () => number {
  let h = 2166136261
  for (const ch of text) h = Math.imul(h ^ ch.codePointAt(0)!, 16777619)
  return () => {
    h = Math.imul(h ^ (h >>> 15), h | 1)
    h ^= h + Math.imul(h ^ (h >>> 7), h | 61)
    return ((h ^ (h >>> 14)) >>> 0) / 4294967296
  }
}

const PALETTES = [
  ['#F4EBDD', '#D9A679', '#8C4A32', '#2E3B36', '#C9CBB1'],
  ['#E8F0EE', '#8FB8AD', '#2F6F64', '#17322F', '#E9B872'],
  ['#FBE9E4', '#F0A89A', '#C4574B', '#5B2333', '#F5D0A9'],
  ['#EAF1F8', '#8DB3D9', '#33608F', '#14273F', '#F2C14E'],
  ['#F6F1E7', '#C7B8E0', '#7A6AA8', '#2D2646', '#F2B5A7'],
  ['#FFF6DC', '#F7C948', '#D97B29', '#4A2C1A', '#6FA287'],
  ['#1C1F2B', '#3E4C74', '#8796C5', '#E4D9C4', '#D98E73'],
  ['#EFF3E6', '#A9BF7E', '#5D7A3A', '#263318', '#E3A25F'],
] as const

type Ctx = { w: number; h: number; r: () => number; p: readonly string[] }
const n = (v: number) => v.toFixed(1)

function hills({ w, h, r, p }: Ctx): string {
  const sun = `<circle cx="${n(w * (0.25 + r() * 0.5))}" cy="${n(h * (0.22 + r() * 0.12))}" r="${n(w * (0.08 + r() * 0.07))}" fill="${p[4]}"/>`
  const layers = [1, 2, 3].map((i) => {
    const y = h * (0.3 + i * 0.16)
    const pts = Array.from({ length: 7 }, (_, k) => [w * (k / 6), y + (r() - 0.5) * h * 0.14] as const)
    const path = pts.slice(1).map(([x, yy], k) => {
      const [px, py] = pts[k]!
      return `C${n((px + x) / 2)} ${n(py)} ${n((px + x) / 2)} ${n(yy)} ${n(x)} ${n(yy)}`
    }).join('')
    return `<path d="M0 ${n(pts[0]![1])}${path}V${h}H0Z" fill="${p[i]}"/>`
  })
  return sun + layers.join('')
}

function arch({ w, h, r, p }: Ctx): string {
  const aw = w * (0.46 + r() * 0.16), x = (w - aw) / 2, top = h * 0.2, floor = h * 0.8
  const potX = x + aw * (0.3 + r() * 0.4), pot = w * 0.09
  const leaves = Array.from({ length: 9 }, (_, i) => {
    const a = -80 + i * 20
    return `<ellipse cx="${n(potX)}" cy="${n(floor - pot * 2.7)}" rx="${n(pot * 0.28)}" ry="${n(pot * (1.1 + r() * 0.7))}" fill="${i % 2 ? p[3] : p[2]}" transform="rotate(${a} ${n(potX)} ${n(floor - pot * 1.5)})"/>`
  }).join('')
  return `<rect y="${n(floor)}" width="${w}" height="${n(h - floor)}" fill="${p[1]}"/>
<path d="M${n(x)} ${n(floor)}V${n(top + aw / 2)}a${n(aw / 2)} ${n(aw / 2)} 0 0 1 ${n(aw)} 0V${n(floor)}Z" fill="${p[4]}"/>${leaves}
<path d="M${n(potX - pot)} ${n(floor - pot * 1.7)}h${n(pot * 2)}l${n(-pot * 0.4)} ${n(pot * 1.9)}h${n(-pot * 1.2)}Z" fill="${p[2]}"/>`
}

function petals({ w, h, r, p }: Ctx): string {
  return Array.from({ length: 5 }, (_, k) => {
    const cx = w * (0.15 + r() * 0.7), cy = h * (0.12 + k * 0.19), s = Math.min(w, h) * (0.12 + r() * 0.1)
    const count = 6 + Math.floor(r() * 5), color = p[1 + (k % 3)]
    const flower = Array.from({ length: count }, (_, i) =>
      `<ellipse cx="${n(cx)}" cy="${n(cy - s * 0.62)}" rx="${n(s * 0.3)}" ry="${n(s * 0.62)}" fill="${color}" transform="rotate(${n((360 / count) * i)} ${n(cx)} ${n(cy)})"/>`).join('')
    return `${flower}<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(s * 0.24)}" fill="${p[4]}"/>`
  }).join('')
}

function tiles({ w, h, r, p }: Ctx): string {
  const s = w / (3 + Math.floor(r() * 3))
  let out = ''
  for (let y = 0; y < h; y += s) for (let x = 0; x < w; x += s) {
    const a = p[Math.floor(r() * 5)], b = p[Math.floor(r() * 5)], q = Math.floor(r() * 4) * 90
    const inner = r() < 0.5 ? `<path d="M0 0H${n(s)}A${n(s)} ${n(s)} 0 0 1 0 ${n(s)}Z" fill="${b}"/>` : `<circle cx="${n(s / 2)}" cy="${n(s / 2)}" r="${n(s * 0.34)}" fill="${b}"/>`
    out += `<g transform="translate(${n(x)} ${n(y)}) rotate(${q} ${n(s / 2)} ${n(s / 2)})"><rect width="${n(s + 1)}" height="${n(s + 1)}" fill="${a}"/>${inner}</g>`
  }
  return out
}

function table({ w, h, r, p }: Ctx): string {
  const cx = w * (0.42 + r() * 0.16), cy = h * (0.45 + r() * 0.1), R = Math.min(w, h) * 0.36
  const bits = Array.from({ length: 16 }, () => {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * R * 0.62
    return `<circle cx="${n(cx + Math.cos(a) * d)}" cy="${n(cy + Math.sin(a) * d)}" r="${n(R * (0.07 + r() * 0.12))}" fill="${p[1 + Math.floor(r() * 4)]}"/>`
  }).join('')
  return `<rect width="${w}" height="${h}" fill="${p[1]}"/><circle cx="${n(cx + 14)}" cy="${n(cy + 22)}" r="${n(R)}" fill="${p[3]}" opacity=".25"/>
<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(R)}" fill="${p[0]}"/><circle cx="${n(cx)}" cy="${n(cy)}" r="${n(R * 0.8)}" fill="none" stroke="${p[1]}" stroke-width="4"/>${bits}`
}

function waves({ w, h, r, p }: Ctx): string {
  const step = h / 9
  return Array.from({ length: 10 }, (_, i) => {
    const y = i * step, a = step * (0.4 + r() * 0.8)
    return `<path d="M0 ${n(y)}C${n(w * 0.25)} ${n(y - a)} ${n(w * 0.35)} ${n(y + a)} ${n(w * 0.5)} ${n(y)}S${n(w * 0.8)} ${n(y - a)} ${w} ${n(y)}V${h}H0Z" fill="${p[i % 5]}"/>`
  }).join('')
}

const SCENES = { hills, arch, petals, tiles, table, waves }
const SCENE_BY_WORD: [RegExp, keyof typeof SCENES][] = [
  [/paisaje|montana|playa|bosque|animal|gato|perro|auto|fantasia/, 'hills'],
  [/decoracion|arquitectura|casa|sala|dormitorio|boda|moda/, 'arch'],
  [/jardin|flor|peinado|maquillaje|tatuaje|fiesta/, 'petals'],
  [/comida|postre|receta|pastel/, 'table'],
  [/una|manualidad|arte|mosaico/, 'tiles'],
  [/fondo|ilustracion|abstracto/, 'waves'],
]

export async function drawFake(prompt: string, shape: Shape): Promise<Buffer> {
  const { width: w, height: h } = SHAPE_SIZE[shape]
  const r = seeded(`${shape}|${prompt}`)
  const plain = prompt.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  const names = Object.keys(SCENES) as (keyof typeof SCENES)[]
  const scene = SCENE_BY_WORD.find(([word]) => word.test(plain))?.[1] ?? names[Math.floor(r() * names.length)]!
  const p = PALETTES[Math.floor(r() * PALETTES.length)]!
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="${p[0]}"/>${SCENES[scene]({ w, h, r, p })}</svg>`
  return sharp(Buffer.from(svg)).png({ compressionLevel: 6 }).toBuffer()
}
