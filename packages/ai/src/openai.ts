import OpenAI, { toFile } from 'openai'
import { zodTextFormat } from 'openai/helpers/zod'
import { z } from 'zod'
import { createBriefer } from './guide.ts'
import {
  embeddingCost, imageCost, MAX_PROMPT_CHARS, RESERVE_INPUT_TOKENS, reserveTokens, textPrice,
} from './pricing.ts'
import {
  AiError, ideaSchema, SHAPE_SIZE,
  type AiProvider, type BatchResult, type ImageLab, type ImageVariant, type Shape,
} from './types.ts'

const EMBEDDING_MODEL = 'text-embedding-3-small'
const MODERATION_MODEL = 'omni-moderation-latest'
/** Lotes recientes entre los que se busca uno en duda. */
const MAX_LISTED = 300
const BATCH_ENDPOINT = '/v1/images/generations'
/** Títulos existentes que se le muestran a GPT para que no los repita. */
const MAX_AVOID = 200
/** Esperas entre reintentos de fallas pasajeras. */
const DELAYS = [1000, 2000, 4000]

const IDEA_RULES = `Escribes ideas para una galería de inspiración: la gente entra a buscar ideas para su casa, su ropa, sus uñas o su cena, las guarda y las copia.
Prohibido: personas reales, marcas y logotipos que existen o que se les parezcan, personajes con dueño, contenido sexual, violencia y menores en situaciones delicadas. Las personas son siempre adultas.
Cada idea se entiende de un vistazo y se puede hacer en la vida real: di colores, materiales y formas concretas.
"temas" trae un punto de partida para cada idea, en orden: dale a cada una un detalle propio. Si hay "tema", todas tratan de eso, cada una con otro enfoque.
Cuando el punto de partida empieza con "libre", inventas tú: algo que la gente buscaría en esta categoría, concreto, que sorprenda y que no se parezca a nada de "yaExisten". Las dos palabras que siguen son una chispa para salir de lo de siempre: piensa a qué te recuerdan y elige desde ahí el tipo, la forma o el uso. No tienen que verse en la imagen; si puestas tal cual quedan raras o poco prácticas, no las pongas. Antes de escribirla, pregúntate si alguien la guardaría para copiarla, comprarla o ponerla de fondo.
"gustan" son los títulos que más guarda y descarga la gente aquí. Sirven para entender su gusto (tipo de motivo, colores, ambiente) y seguirlo en más o menos una de cada tres ideas, siempre con otro motivo.
"foto" dice cómo se ven las imágenes de esta categoría: respétalo en "prompt". Si el "tema" muestra otra cosa, manda el tema y de "foto" toma solo la textura y el encuadre.
"ambientes" trae la luz y los colores de cada idea, en orden. Síguelos aunque "foto" sugiera otros, salvo que el tema los haga imposibles, y dilo en "prompt". El motivo siempre se ve claro y bien iluminado, también de noche.
Si salen personas, cambia de una idea a otra el tono de piel (de muy clara a muy oscura), la edad y el tipo de pelo, y dilo en "prompt".
"prompt" describe la imagen con detalle: tema, lugar, luz, encuadre y texturas. "texto" dice si puede llevar palabras o una marca inventada; si no viene, ninguna. Si la gente pide una marca real, haz el mismo tipo de producto con una marca inventada, sin copiar su emblema, sus colores de siempre ni un modelo reconocible, y no la nombres en ningún campo.
Si es una foto, debe parecer tomada por una persona en un lugar real: luz creíble, objetos con uso, pequeñas imperfecciones, colores naturales y composición sin simetría perfecta. Evita la piel lisa como plástico, el brillo exagerado, los colores saturados, los fondos irreales y las manos con dedos de más.
Varía el encuadre, el lugar y los objetos: que dos ideas no parezcan tomadas en el mismo cuarto. Unas tres de cada cuatro en vertical (portrait), el resto cuadradas u horizontales.
Los títulos son cortos y naturales, en español, como los escribiría quien busca. También en español la descripción, el texto alternativo y las etiquetas (de 3 a 6, en minúsculas).
No repitas ni imites los títulos que ya existen, ni la misma idea con otras palabras: cambia el motivo, no solo el color o el lugar.`

const ideasSchema = z.object({ ideas: z.array(ideaSchema) })

type Usage = { input_tokens?: number; output_tokens?: number }
type ImageBody = { data?: { b64_json?: string }[]; usage?: Usage; model?: string }

export type OpenAiOptions = {
  /** Las pruebas pasan un cliente simulado. */
  client?: OpenAI
  sleep?: (ms: number) => Promise<void>
}

export function createOpenAiProvider(
  env: Record<string, string | undefined>,
  options: OpenAiOptions = {},
): AiProvider & ImageLab {
  const key = env.OPENAI_API_KEY ?? ''
  // Sin reintentos del paquete: uno a ciegas puede cobrar dos veces. Tampoco sus registros.
  const client = options.client ?? new OpenAI({ apiKey: key, maxRetries: 0, timeout: 5 * 60_000, logLevel: 'off' })
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>((done) => setTimeout(done, ms)))
  const model = env.OPENAI_IMAGE_MODEL || 'gpt-image-2.6-flare'
  const quality = env.OPENAI_IMAGE_QUALITY || 'medium'
  const briefFor = createBriefer()

  const hide = (text: string) => (key ? text.replaceAll(key, '***') : text).replace(/sk-[\w*.-]+/g, '***')

  /** Sin el error original: podría arrastrar la clave en el mensaje o las cabeceras. */
  function clean(error: unknown, kind: 'safe' | 'paid' | 'once'): AiError {
    if (error instanceof AiError) return error
    const status = (error as { status?: number }).status
    const code = String((error as { code?: unknown }).code ?? '')
    const message = hide(error instanceof Error ? error.message : String(error))
    return new AiError(`OpenAI: ${message}`, {
      // Si respondió con un error, no cobró. Si no respondió, o falló al crear un lote, no se sabe.
      charge: kind !== 'safe' && (status === undefined || (kind === 'once' && status >= 500)) ? 'unknown' : 0,
      blocked: /moderation|content_policy|safety/.test(code),
    })
  }

  /**
   * `safe`: repetir no cobra de más, también tras un corte de red.
   * `paid`: cobra; solo se repite si el servidor respondió que no la hizo.
   * `once`: repetir podría duplicar el trabajo; solo ante un 429.
   */
  async function call<T>(kind: 'safe' | 'paid' | 'once', run: () => PromiseLike<T>): Promise<T> {
    for (let attempt = 0; ; attempt++) {
      try {
        return await run()
      } catch (error) {
        const status = (error as { status?: number }).status
        const again = status === 429
          || (kind !== 'once' && status !== undefined && status >= 500)
          || (kind === 'safe' && error instanceof OpenAI.APIConnectionError)
        const delay = DELAYS[attempt]
        if (!again || delay === undefined) throw clean(error, kind)
        await sleep(delay)
      }
    }
  }

  const estimate = (variant: ImageVariant, batch: boolean, tokens = reserveTokens(variant.quality, variant.size)) =>
    imageCost(variant.model, { input: RESERVE_INPUT_TOKENS, output: tokens }, batch)

  /** El dueño puede ajustar la reserva cuando conozca los tokens reales. */
  function reservedUsd(batch: boolean): number {
    const own = Number(env.OPENAI_IMAGE_RESERVE_TOKENS)
    // La forma no llega aquí: las tres tienen como máximo los píxeles de la vertical.
    return estimate({ model, quality, size: '1024x1536' }, batch, own > 0 ? own : undefined)
  }

  const sizeOf = (shape: Shape) => `${SHAPE_SIZE[shape].width}x${SHAPE_SIZE[shape].height}`
  const requestBody = (variant: ImageVariant, prompt: string) => ({
    model: variant.model,
    quality: variant.quality as 'medium',
    size: variant.size,
    n: 1,
    output_format: 'png' as const,
    prompt: prompt.slice(0, MAX_PROMPT_CHARS),
  })

  /** Imagen y costo a partir de los tokens que informa la respuesta. */
  function readImage(body: ImageBody, used: ImageVariant, batch: boolean) {
    const output = body.usage?.output_tokens
    const costUsd = output === undefined
      ? estimate(used, batch)
      : imageCost(used.model, { input: body.usage?.input_tokens ?? 0, output }, batch)
    const b64 = body.data?.[0]?.b64_json
    if (!b64) throw new AiError('OpenAI no devolvió la imagen.', { charge: costUsd })
    return { image: Buffer.from(b64, 'base64'), mime: 'image/png', costUsd, model: used.model, tokens: output }
  }

  async function generateVariant({ prompt, ...variant }: ImageVariant & { prompt: string }) {
    estimate(variant, false) // Falla aquí si no hay precio, antes de gastar.
    const response = await call('paid', () => client.images.generate({ ...requestBody(variant, prompt), stream: false }))
    return readImage(response as ImageBody, variant, false)
  }

  function textSetup(count: number) {
    const textModel = env.OPENAI_TEXT_MODEL
    if (!textModel) throw new Error('Falta la variable OPENAI_TEXT_MODEL con el modelo de texto de OpenAI.')
    const price = textPrice(env)
    const maxOutput = 2000 + count * 600
    // Instrucciones, esquema y hasta 200 títulos caben de sobra en 10.000 tokens.
    return { textModel, price, maxOutput, maxUsd: (10_000 * price.input + maxOutput * price.output) / 1e6 }
  }

  async function readLines(fileId: string): Promise<Record<string, any>[]> {
    const text = await call('safe', async () => (await client.files.content(fileId)).text())
    return text.split('\n').filter((line) => line.trim()).map((line) => JSON.parse(line))
  }

  function batchResult(line: Record<string, any>): BatchResult {
    const customId = String(line.custom_id)
    const body = line.response?.body
    const fail = (error: unknown, extra: { costUsd?: number; blocked?: boolean } = {}) =>
      ({ customId, ok: false as const, error: hide(String(error)), ...extra })
    if (line.response?.status_code !== 200) {
      const error = body?.error ?? line.error ?? {}
      return fail(error.message ?? 'La imagen no salió.', { blocked: /moderation|content_policy|safety/.test(String(error.code ?? '')) })
    }
    try {
      const used = { model: body.model ?? model, quality, size: '1024x1536' }
      const { tokens: _, ...made } = readImage(body, used, true)
      return { customId, ok: true, ...made }
    } catch (error) {
      return fail((error as Error).message, { costUsd: error instanceof AiError && error.charge !== 'unknown' ? error.charge : reservedUsd(true) })
    }
  }

  return {
    name: 'openai',

    estimateImageUsd: (mode) => reservedUsd(mode === 'batch'),
    estimateVariantUsd: (variant) => estimate(variant, false),
    estimateTextUsd: (count) => textSetup(count).maxUsd,
    // Un token nunca ocupa menos de un carácter en la práctica: sobra margen.
    estimateEmbeddingUsd: (texts) => embeddingCost(EMBEDDING_MODEL, texts.join('').length + texts.length),

    generate: ({ prompt, shape }) => generateVariant({ prompt, model, quality, size: sizeOf(shape) }),
    generateVariant,

    async writeIdeas({ category, count, topic, avoid, made, liked = [] }) {
      const { textModel, price, maxOutput } = textSetup(count)
      const { temas, ...look } = briefFor(category.id, count, made)
      const response = await call('paid', () => client.responses.create({
        model: textModel,
        instructions: IDEA_RULES,
        input: JSON.stringify({
          pide: `Escribe ${count} ideas`,
          categoria: category.name,
          ...(topic ? { tema: topic.slice(0, 100) } : { temas }),
          ...look,
          ...(liked.length > 0 && { gustan: liked.map((title) => title.slice(0, 80)) }),
          yaExisten: avoid.slice(-MAX_AVOID).map((title) => title.slice(0, 80)),
        }),
        max_output_tokens: maxOutput,
        store: false,
        text: { format: zodTextFormat(ideasSchema, 'ideas') },
      }))
      const costUsd = ((response.usage?.input_tokens ?? 0) * price.input + (response.usage?.output_tokens ?? 0) * price.output) / 1e6
      try {
        if (response.status !== 'completed') throw new Error('respuesta incompleta')
        const { ideas } = ideasSchema.parse(JSON.parse(response.output_text))
        return { ideas: ideas.slice(0, count), costUsd }
      } catch {
        throw new AiError('OpenAI no devolvió ideas válidas.', { charge: costUsd })
      }
    },

    async moderate({ text, image }) {
      const mime = image?.[0] === 0x89 ? 'image/png' : image?.[0] === 0xff ? 'image/jpeg' : 'image/webp'
      const response = await call('safe', () => client.moderations.create({
        model: MODERATION_MODEL,
        input: [
          ...(text ? [{ type: 'text' as const, text }] : []),
          ...(image ? [{ type: 'image_url' as const, image_url: { url: `data:${mime};base64,${image.toString('base64')}` } }] : []),
        ],
      }))
      const flagged = response.results.find((r) => r.flagged)
      if (!flagged) return { allowed: true }
      const reasons = Object.entries(flagged.categories).filter(([, on]) => on).map(([name]) => name)
      return { allowed: false, reason: reasons.join(', ') }
    },

    async embed(texts) {
      if (!texts.length) return { vectors: [], costUsd: 0 }
      // Cuesta fracciones de centavo: repetir tras un corte no cambia las cuentas.
      const response = await call('safe', () => client.embeddings.create({ model: EMBEDDING_MODEL, dimensions: 1536, input: texts }))
      const vectors = [...response.data].sort((a, b) => a.index - b.index).map((d) => d.embedding)
      return { vectors, costUsd: embeddingCost(EMBEDDING_MODEL, response.usage.prompt_tokens) }
    },

    async submitBatch(items, key) {
      estimate({ model, quality, size: '1024x1536' }, true) // Falla aquí si no hay precio.
      const lines = items.map(({ customId, prompt, shape }) => JSON.stringify({
        custom_id: customId, method: 'POST', url: BATCH_ENDPOINT,
        body: requestBody({ model, quality, size: sizeOf(shape) }, prompt),
      }))
      const data = Buffer.from(`${lines.join('\n')}\n`)
      const file = await call('safe', async () => client.files.create({ file: await toFile(data, 'lote.jsonl'), purpose: 'batch' }))
      const batch = await call('once', () => client.batches.create({
        input_file_id: file.id, endpoint: BATCH_ENDPOINT, completion_window: '24h', metadata: { envio: key },
      }))
      return { batchId: batch.id }
    },

    async findBatch(key) {
      return call('safe', async () => {
        let seen = 0
        for await (const batch of client.batches.list({ limit: 100 })) {
          if (batch.metadata?.envio === key) return { batchId: batch.id }
          if (++seen >= MAX_LISTED) break
        }
        return null
      })
    },

    async readBatch(batchId) {
      const batch = await call('safe', () => client.batches.retrieve(batchId))
      if (!['completed', 'failed', 'expired', 'cancelled'].includes(batch.status)) return { status: 'running', results: [] }
      // Un lote caducado o cancelado puede traer una parte hecha, y esa sí se cobra.
      const results: BatchResult[] = []
      for (const fileId of [batch.output_file_id, batch.error_file_id]) {
        if (fileId) results.push(...(await readLines(fileId)).map(batchResult))
      }
      return { status: batch.status === 'completed' || results.length ? 'done' : 'failed', results }
    },
  }
}
