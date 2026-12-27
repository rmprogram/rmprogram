import type { AiProvider, ImageLab, ImageVariant } from '@vizora/ai'
import { getSettings, schema } from '@vizora/db'
import { eq } from 'drizzle-orm'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { createJob, type BotDeps } from './pipeline.ts'
import { createWallet } from './wallet.ts'

const MODELS = ['gpt-image-2.6-flare', 'gpt-image-2.6-sunburst']
const VARIANTS: ImageVariant[] = [
  ...['low', 'medium', 'high'].flatMap((quality) => MODELS.map((model) => ({ model, quality, size: '1024x1536' }))),
  // Uno mayor que la vertical normal.
  ...MODELS.map((model) => ({ model, quality: 'medium', size: '1536x2304' })),
]
/** Una mano: lo más buscado y lo más difícil de hacer creíble. */
const PROMPT = 'Primer plano de una mano adulta relajada sobre un suéter de lana, uñas cortas almendradas en tono nude con una línea blanca fina en la punta. Piel natural con poros y cutícula real, luz de ventana, una taza desenfocada al fondo. Foto espontánea, colores naturales, sin texto.'

/** El generador de mentira no distingue variantes: sirve para probar el recorrido. */
function labOf(ai: AiProvider): ImageLab {
  if ('generateVariant' in ai) return ai as AiProvider & ImageLab
  return {
    estimateVariantUsd: () => ai.estimateImageUsd('now'),
    generateVariant: ({ prompt }) => ai.generate({ prompt, shape: 'portrait' }),
  }
}

/** Crea la misma imagen con varias combinaciones y anota cuánto costó cada una. */
export async function runCompare(
  deps: BotDeps,
  { maxUsd, outDir, variants = VARIANTS }: { maxUsd: number; outDir: string; variants?: ImageVariant[] },
): Promise<void> {
  const { db } = deps
  if ((await getSettings(db)).botPaused) throw new Error('El bot está en pausa.')
  const lab = labOf(deps.ai)
  // Falla antes de gastar si alguna combinación no tiene precio.
  const planned = variants.map((variant) => ({ variant, estimate: lab.estimateVariantUsd(variant) }))
  await mkdir(outDir, { recursive: true })

  const id = await createJob(db, { kind: 'compare', requested: variants.length })
  const setStatus = (status: 'running' | 'done') =>
    db.update(schema.generationJobs).set({ status, updatedAt: new Date() }).where(eq(schema.generationJobs.id, id))
  await setStatus('running')
  const wallet = createWallet(db, { jobId: id, ignoreDaily: true, cap: { maxUsd, spentUsd: 0 } })
  const rows = [
    '| Modelo | Calidad | Tamaño | Tokens | Costo (USD) | Segundos | Archivo |',
    '|---|---|---|---|---|---|---|',
  ]

  for (const [i, { variant, estimate }] of planned.entries()) {
    if (deps.signal?.aborted) break
    const row = (tokens: unknown, cost: string, seconds: string, file: string) =>
      rows.push(`| ${variant.model} | ${variant.quality} | ${variant.size} | ${tokens} | ${cost} | ${seconds} | ${file} |`)
    const reservation = await wallet.reserve('image', estimate)
    if (!reservation) {
      row('-', '-', '-', 'sin saldo')
    } else {
      const start = Date.now()
      try {
        const made = await lab.generateVariant({ ...variant, prompt: PROMPT })
        await wallet.settle(reservation.id, made.costUsd)
        const file = `${i + 1}-${variant.model}-${variant.quality}-${variant.size}.png`
        await writeFile(join(outDir, file), made.image)
        row(made.tokens ?? '-', made.costUsd.toFixed(4), ((Date.now() - start) / 1000).toFixed(1), file)
      } catch (error) {
        await wallet.fail(reservation, error)
        row('-', '-', '-', `falló: ${(error as Error).message.replace(/[|\n]/g, ' ')}`)
      }
    }
    // Se escribe en cada paso: si se corta, lo pagado queda anotado.
    await writeFile(join(outDir, 'tabla.md'), `${rows.join('\n')}\n`)
    deps.log?.(rows.at(-1)!)
  }
  await setStatus('done')
}
