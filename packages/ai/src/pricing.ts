/**
 * Precios en dólares por millón de tokens, y cuánto apartar antes de cada llamada.
 * El de salida de imagen es el del diseño. El de entrada es el más alto de la tabla de OpenAI, para no quedarse corto.
 */
const IMAGE_PRICES: Record<string, { input: number; output: number }> = {
  'gpt-image-2.6-flare': { input: 8, output: 30 },
  'gpt-image-2.6-sunburst': { input: 8, output: 30 },
}
/** El lote cuesta la mitad. */
export const BATCH_FACTOR = 0.5

const EMBEDDING_PRICES: Record<string, number> = { 'text-embedding-3-small': 0.02 }

/** Tokens de salida que se apartan por imagen de 1024 x 1536. Holgados a propósito. */
const RESERVE_TOKENS: Record<string, number> = { low: 1000, medium: 2000, high: 7000, xhigh: 14_000, max: 28_000 }
const BASE_PIXELS = 1024 * 1536
/** Máximo de entrada de una imagen: el texto se recorta a `MAX_PROMPT_CHARS`. */
export const RESERVE_INPUT_TOKENS = 1000
export const MAX_PROMPT_CHARS = 2000

export function imagePrice(model: string): { input: number; output: number } {
  const price = IMAGE_PRICES[model.replace(/-\d{4}-\d{2}-\d{2}$/, '')]
  if (!price) throw new Error(`No se conoce el precio del modelo de imagen "${model}". Agrégalo en pricing.ts.`)
  return price
}

export function imageCost(model: string, usage: { input: number; output: number }, batch = false): number {
  const price = imagePrice(model)
  return ((usage.input * price.input + usage.output * price.output) / 1e6) * (batch ? BATCH_FACTOR : 1)
}

export function reserveTokens(quality: string, size: string): number {
  const tokens = RESERVE_TOKENS[quality]
  if (!tokens) throw new Error(`Calidad de imagen sin estimación: "${quality}". Usa low, medium, high, xhigh o max.`)
  const [width = 0, height = 0] = size.split('x').map(Number)
  return Math.ceil(tokens * Math.max(1, (width * height) / BASE_PIXELS || 1))
}

export function embeddingCost(model: string, tokens: number): number {
  const price = EMBEDDING_PRICES[model]
  if (price === undefined) throw new Error(`No se conoce el precio del modelo de vectores "${model}".`)
  return (tokens * price) / 1e6
}

/** El modelo de texto lo elige el dueño, así que su precio también llega por variables. */
export function textPrice(env: Record<string, string | undefined>): { input: number; output: number } {
  const read = (name: string) => {
    const value = Number(env[name])
    if (!env[name] || !(value >= 0)) throw new Error(`Falta la variable ${name} con el precio del modelo de texto en USD por millón de tokens.`)
    return value
  }
  return { input: read('OPENAI_TEXT_INPUT_USD_PER_MTOK'), output: read('OPENAI_TEXT_OUTPUT_USD_PER_MTOK') }
}
