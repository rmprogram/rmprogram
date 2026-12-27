import OpenAI from 'openai'
import { expect, test, vi } from 'vitest'
import { createAi } from './index.ts'
import { createOpenAiProvider } from './openai.ts'
import { AiError } from './types.ts'

const KEY = 'sk-proj-secreta123'
const env = {
  AI_PROVIDER: 'openai', OPENAI_API_KEY: KEY, OPENAI_TEXT_MODEL: 'modelo-texto',
  OPENAI_TEXT_INPUT_USD_PER_MTOK: '1', OPENAI_TEXT_OUTPUT_USD_PER_MTOK: '10',
}
const png = Buffer.from('imagen').toString('base64')
const usage = { input_tokens: 100, output_tokens: 1000, total_tokens: 1100, input_tokens_details: { text_tokens: 100, image_tokens: 0 } }
const httpError = (status: number, code?: string) =>
  OpenAI.APIError.generate(status, { error: { message: `falló con ${KEY}`, code } }, undefined, new Headers())

function setup(client: object, extra: Record<string, string> = {}) {
  const sleep = vi.fn(async () => {})
  return { ai: createOpenAiProvider({ ...env, ...extra }, { client: client as OpenAI, sleep }), sleep }
}

test('crea con el modelo y la calidad de las variables y calcula el costo por tokens', async () => {
  const generate = vi.fn(async () => ({ data: [{ b64_json: png }], usage }))
  const { ai } = setup({ images: { generate } }, { OPENAI_IMAGE_MODEL: 'gpt-image-2.6-sunburst', OPENAI_IMAGE_QUALITY: 'high' })
  const made = await ai.generate({ prompt: 'faro', shape: 'portrait' })
  expect(generate).toHaveBeenCalledWith(expect.objectContaining({ model: 'gpt-image-2.6-sunburst', quality: 'high', size: '1024x1536', n: 1 }))
  expect(made.costUsd).toBeCloseTo((1000 * 30 + 100 * 8) / 1e6, 9)
  expect(made.model).toBe('gpt-image-2.6-sunburst')
  expect(made.image.toString()).toBe('imagen')
})

test('por defecto usa flare en calidad media y aparta de sobra', async () => {
  const generate = vi.fn(async () => ({ data: [{ b64_json: png }], usage }))
  const { ai } = setup({ images: { generate } })
  await ai.generate({ prompt: 'faro', shape: 'square' })
  expect(generate).toHaveBeenCalledWith(expect.objectContaining({ model: 'gpt-image-2.6-flare', quality: 'medium' }))
  expect(ai.estimateImageUsd('now')).toBeGreaterThanOrEqual(2000 * 30 / 1e6)
  expect(ai.estimateImageUsd('batch')).toBeCloseTo(ai.estimateImageUsd('now') / 2, 9)
})

test('un modelo de imagen sin precio falla antes de gastar', async () => {
  const generate = vi.fn()
  const create = vi.fn()
  const { ai } = setup({ images: { generate }, files: { create }, batches: { create } }, { OPENAI_IMAGE_MODEL: 'otro-modelo' })
  expect(() => ai.estimateImageUsd('now')).toThrow('otro-modelo')
  await expect(ai.generate({ prompt: 'x', shape: 'square' })).rejects.toThrow('precio')
  await expect(ai.submitBatch([{ customId: 'a', prompt: 'x', shape: 'square' }], "x")).rejects.toThrow('precio')
  expect(generate).not.toHaveBeenCalled()
  expect(create).not.toHaveBeenCalled()
})

test('sin modelo de texto el error dice qué variable poner', async () => {
  const create = vi.fn()
  const { ai } = setup({ responses: { create } }, { OPENAI_TEXT_MODEL: '' })
  expect(() => ai.estimateTextUsd(1)).toThrow('OPENAI_TEXT_MODEL')
  await expect(ai.writeIdeas({ category: { id: 'unas', name: 'Uñas' }, count: 1, avoid: [] })).rejects.toThrow('OPENAI_TEXT_MODEL')
  expect(create).not.toHaveBeenCalled()
})

test('escribe ideas y cobra el texto', async () => {
  const one = { prompt: 'p', title: 't', description: 'd', alt: 'a', tags: ['x'], shape: 'square' }
  const create = vi.fn(async (_body: Record<string, unknown>) => ({ status: 'completed', output_text: JSON.stringify({ ideas: [one, one, one] }), usage: { input_tokens: 500, output_tokens: 200 } }))
  const { ai } = setup({ responses: { create } })
  const result = await ai.writeIdeas({ category: { id: 'unas', name: 'Uñas' }, count: 2, topic: 'luna', avoid: ['Vieja'] })
  expect(result.ideas).toHaveLength(2)
  expect(result.costUsd).toBeCloseTo((500 * 1 + 200 * 10) / 1e6, 9)
  const body = create.mock.calls[0]![0]
  expect(body.model).toBe('modelo-texto')
  expect(String(body.instructions)).toMatch(/personas reales[\s\S]*marcas[\s\S]*menores/)
  expect(JSON.parse(String(body.input))).toMatchObject({ tema: 'luna', foto: expect.stringContaining('mano'), ambientes: [expect.any(String), expect.any(String)] })
  expect(JSON.parse(String(body.input))).not.toHaveProperty('temas')
  await ai.writeIdeas({ category: { id: 'unas', name: 'Uñas' }, count: 2, avoid: [] })
  expect(JSON.parse(String(create.mock.calls[1]![0].input)).temas).toHaveLength(2)
  expect(ai.estimateTextUsd(2)).toBeGreaterThanOrEqual((body.max_output_tokens as number) * 10 / 1e6)
})

test('una respuesta de texto inservible informa lo que ya costó', async () => {
  const create = vi.fn(async () => ({ status: 'incomplete', output_text: '{', usage: { input_tokens: 500, output_tokens: 200 } }))
  const { ai } = setup({ responses: { create } })
  const error = await ai.writeIdeas({ category: { id: 'unas', name: 'Uñas' }, count: 1, avoid: [] }).catch((e: AiError) => e)
  expect((error as AiError).charge).toBeCloseTo(0.0025, 9)
})

test('modera texto e imagen', async () => {
  const create = vi.fn(async (_body: unknown) => ({ results: [{ flagged: true, categories: { violence: true, sexual: false } }] }))
  const { ai } = setup({ moderations: { create } })
  expect(await ai.moderate({ text: 'algo', image: Buffer.from([0x89, 0x50, 0x4e, 0x47]) })).toEqual({ allowed: false, reason: 'violence' })
  expect(create.mock.calls[0]![0]).toMatchObject({
    model: 'omni-moderation-latest',
    input: [{ type: 'text', text: 'algo' }, { type: 'image_url', image_url: { url: expect.stringMatching(/^data:image\/png;base64,/) } }],
  })
})

test('vectores de 1536 con su costo', async () => {
  const create = vi.fn(async () => ({ data: [{ index: 1, embedding: [2] }, { index: 0, embedding: [1] }], usage: { prompt_tokens: 1000 } }))
  const { ai } = setup({ embeddings: { create } })
  const result = await ai.embed(['a', 'b'])
  expect(create).toHaveBeenCalledWith({ model: 'text-embedding-3-small', dimensions: 1536, input: ['a', 'b'] })
  expect(result.vectors).toEqual([[1], [2]])
  expect(result.costUsd).toBeCloseTo(0.00002, 9)
})

test('reintenta con espera creciente las fallas pasajeras', async () => {
  const generate = vi.fn()
    .mockRejectedValueOnce(httpError(429)).mockRejectedValueOnce(httpError(503))
    .mockResolvedValue({ data: [{ b64_json: png }], usage })
  const { ai, sleep } = setup({ images: { generate } })
  await ai.generate({ prompt: 'x', shape: 'square' })
  expect(generate).toHaveBeenCalledTimes(3)
  expect(sleep.mock.calls).toEqual([[1000], [2000]])
})

test('no reintenta lo que no es pasajero ni muestra la clave', async () => {
  const generate = vi.fn().mockRejectedValue(httpError(401))
  const { ai } = setup({ images: { generate } })
  const error = await ai.generate({ prompt: 'x', shape: 'square' }).catch((e) => e) as AiError
  expect(generate).toHaveBeenCalledTimes(1)
  expect(error).toBeInstanceOf(AiError)
  expect(error.charge).toBe(0)
  expect(`${error.message} ${error.stack} ${JSON.stringify(error)} ${String(error.cause)}`).not.toContain('secreta')
})

test('tras un corte de red no repite una creación, que podría cobrarse dos veces', async () => {
  const generate = vi.fn().mockRejectedValue(new OpenAI.APIConnectionError({ message: 'corte' }))
  const create = vi.fn().mockRejectedValueOnce(new OpenAI.APIConnectionError({ message: 'corte' }))
    .mockResolvedValue({ results: [{ flagged: false, categories: {} }] })
  const { ai } = setup({ images: { generate }, moderations: { create } })
  const error = await ai.generate({ prompt: 'x', shape: 'square' }).catch((e) => e) as AiError
  expect(generate).toHaveBeenCalledTimes(1)
  expect(error.charge).toBe('unknown')
  expect((await ai.moderate({ text: 'x' })).allowed).toBe(true)
  expect(create).toHaveBeenCalledTimes(2)
})

test('el rechazo del filtro de imágenes se reconoce', async () => {
  const { ai } = setup({ images: { generate: vi.fn().mockRejectedValue(httpError(400, 'moderation_blocked')) } })
  const error = await ai.generate({ prompt: 'x', shape: 'square' }).catch((e) => e) as AiError
  expect(error.blocked).toBe(true)
})

test('el lote se envía como un archivo y sin reintentos que dupliquen', async () => {
  const upload = vi.fn(async (_body: { file: File; purpose: string }) => ({ id: 'file-1' }))
  const create = vi.fn(async (_body: unknown) => ({ id: 'batch-1' }))
  const { ai } = setup({ files: { create: upload }, batches: { create } })
  expect(await ai.submitBatch([{ customId: 'a', prompt: 'faro', shape: 'landscape' }], 'envio-1')).toEqual({ batchId: 'batch-1' })
  expect(JSON.parse((await upload.mock.calls[0]![0].file.text()).trim())).toEqual({
    custom_id: 'a', method: 'POST', url: '/v1/images/generations',
    body: { model: 'gpt-image-2.6-flare', quality: 'medium', size: '1536x1024', n: 1, output_format: 'png', prompt: 'faro' },
  })
  expect(create).toHaveBeenCalledWith({ input_file_id: 'file-1', endpoint: '/v1/images/generations', completion_window: '24h', metadata: { envio: 'envio-1' } })
  // Un 500 puede llegar con el lote ya creado: no se repite y queda en duda.
  create.mockReset().mockRejectedValue(httpError(500))
  await expect(ai.submitBatch([{ customId: 'a', prompt: 'faro', shape: 'square' }], 'envio-2')).rejects.toMatchObject({ charge: 'unknown' })
  expect(create).toHaveBeenCalledTimes(1)
  create.mockReset().mockRejectedValue(httpError(400))
  await expect(ai.submitBatch([{ customId: 'a', prompt: 'faro', shape: 'square' }], 'envio-3')).rejects.toMatchObject({ charge: 0 })
})

test('encuentra un lote ya enviado por su marca', async () => {
  const list = vi.fn(async function* () {
    yield { id: 'batch-9', metadata: null }
    yield { id: 'batch-1', metadata: { envio: 'envio-1' } }
  })
  const { ai } = setup({ batches: { list: () => list() } })
  expect(await ai.findBatch('envio-1')).toEqual({ batchId: 'batch-1' })
  expect(await ai.findBatch('envio-5')).toBeNull()
})

test('lee un lote caducado: entrega lo que salió, a mitad de precio', async () => {
  const lines = (...rows: object[]) => new Response(rows.map((r) => JSON.stringify(r)).join('\n'))
  const content = vi.fn(async (id: string) => id === 'out'
    ? lines({ custom_id: 'a', response: { status_code: 200, body: { data: [{ b64_json: png }], usage } } })
    : lines({ custom_id: 'b', response: { status_code: 400, body: { error: { code: 'moderation_blocked', message: 'no' } } } }))
  const retrieve = vi.fn().mockResolvedValueOnce({ status: 'in_progress' })
    .mockResolvedValue({ status: 'expired', output_file_id: 'out', error_file_id: 'err' })
  const { ai } = setup({ batches: { retrieve }, files: { content } })
  expect((await ai.readBatch('batch-1')).status).toBe('running')
  const { status, results } = await ai.readBatch('batch-1')
  expect(status).toBe('done')
  expect(results[0]).toMatchObject({ customId: 'a', ok: true, costUsd: (1000 * 15 + 100 * 4) / 1e6 })
  expect(results[1]).toMatchObject({ customId: 'b', ok: false, blocked: true })
})

test('con clave y AI_PROVIDER=openai se usa OpenAI, sin exigir el modelo de texto al arrancar', () => {
  expect(createAi({ AI_PROVIDER: 'openai', OPENAI_API_KEY: KEY }).name).toBe('openai')
})
