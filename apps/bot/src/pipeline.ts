import { AiError, ideaSchema, type AiProvider, type GeneratedImage } from '@vizora/ai'
import { getSettings, schema, type Db } from '@vizora/db'
import { ingestImage, type Storage } from '@vizora/media'
import { TRIAL_CATEGORY_IDS } from '@vizora/shared'
import { and, asc, cosineDistance, eq, sql } from 'drizzle-orm'
import { setTimeout as delay } from 'node:timers/promises'
import { writeIdeas } from './ideas.ts'
import { activeCategories, chooseTopics, type Topic } from './topics.ts'
import { createWallet, type Cap, type Wallet } from './wallet.ts'

export type BotDeps = {
  db: Db
  storage: Storage
  ai: AiProvider
  /** Espera el resultado del lote en este mismo proceso. */
  waitForBatch?: boolean
  pollMs?: number
  maxWaitMs?: number
  /** Cuánto se espera a que aparezca un lote enviado sin respuesta antes de darlo por no enviado. */
  sendGraceMs?: number
  /** Imágenes por lote. */
  maxBatch?: number
  cap?: Cap
  /** Carga pedida a mano en esta corrida: salta el límite del día y completa lo pedido. */
  manualLoad?: boolean
  /** Al abortar, termina lo que tiene entre manos y deja el resto para después. */
  signal?: AbortSignal
  log?: (message: string) => void
}

type Job = typeof schema.generationJobs.$inferSelect
type Item = typeof schema.generationItems.$inferSelect
type Status = Job['status']

const MAX_ATTEMPTS = 3
/** Un lote se lee entero en memoria y cada imagen pesa unos 3 MB. Alcanza para lo de un día. */
const MAX_BATCH = 40
const JOB_LOCK = 727_002
const HEARTBEAT_MS = 60_000
const SEND_GRACE_MS = 10 * 60_000
/** Días que se insiste en guardar una imagen ya pagada. */
const KEEP_TRYING_MS = 7 * 86_400_000
const LIMIT_REACHED = 'Se alcanzó el límite de gasto.'
const OPEN: Status[] = ['pending', 'running', 'waiting_batch']

export async function createJob(
  db: Db,
  input: { kind: Job['kind']; requested: number; query?: string; requestedBy?: string },
): Promise<string> {
  const [row] = await db.insert(schema.generationJobs).values(input).returning({ id: schema.generationJobs.id })
  return row!.id
}

async function updateJob(db: Db, id: string, values: Partial<typeof schema.generationJobs.$inferInsert>) {
  await db.update(schema.generationJobs).set({ ...values, updatedAt: new Date() }).where(eq(schema.generationJobs.id, id))
}

const loadItems = (db: Db, jobId: string) =>
  db.select().from(schema.generationItems).where(eq(schema.generationItems.jobId, jobId))
    .orderBy(asc(schema.generationItems.createdAt), asc(schema.generationItems.id))

async function updateItem(db: Db, id: string, values: Partial<typeof schema.generationItems.$inferInsert>) {
  await db.update(schema.generationItems).set(values).where(eq(schema.generationItems.id, id))
}

/** Tras un intento fallido: otra vez, o se abandona. */
const retryStatus = (attempts: number) => (attempts >= MAX_ATTEMPTS ? 'failed' as const : 'pending' as const)

const sendKey = (jobId: string, sendingAt: Date) => `${jobId}/${sendingAt.getTime()}`

/** Ejecuta o retoma un trabajo. Si otro proceso lo tiene, no hace nada. */
export async function runJob(deps: BotDeps, jobId: string): Promise<void> {
  const lock = await deps.db.$client.connect()
  try {
    const { rows } = await lock.query('select pg_try_advisory_lock($1, hashtext($2)) as ok', [JOB_LOCK, jobId])
    if (!rows[0].ok) return
    // La marca de actividad evita que se tome por abandonado mientras sigue vivo.
    const beat = setInterval(() => void updateJob(deps.db, jobId, {}).catch(() => {}), HEARTBEAT_MS)
    try {
      await execute(deps, jobId)
    } finally {
      clearInterval(beat)
      await lock.query('select pg_advisory_unlock($1, hashtext($2))', [JOB_LOCK, jobId])
    }
  } finally {
    lock.release()
  }
}

async function execute(deps: BotDeps, jobId: string): Promise<void> {
  const { db } = deps
  const [job] = await db.select().from(schema.generationJobs).where(eq(schema.generationJobs.id, jobId))
  if (!job || !OPEN.includes(job.status)) return
  const wallet = createWallet(db, { jobId, ignoreDaily: deps.manualLoad, cap: deps.cap })
  const startedAt = Date.now()
  await updateJob(db, jobId, { status: 'running' })
  const sendingAt = async () => (await db.select({ at: schema.generationJobs.sendingAt })
    .from(schema.generationJobs).where(eq(schema.generationJobs.id, jobId)))[0]!.at

  try {
    let limited = false
    for (;;) {
      const items = await loadItems(db, jobId)
      const unanswered = await sendingAt()
      const submitted = items.filter((i) => i.status === 'submitted')
      if (unanswered || submitted.length) {
        if (unanswered
          ? await resolveSending(deps, wallet, jobId, unanswered, items)
          : await collect(deps, wallet, jobId, submitted)) continue
        const wait = deps.waitForBatch && !deps.signal?.aborted && Date.now() - startedAt < (deps.maxWaitMs ?? 25 * 3_600_000)
        if (!wait) return await updateJob(db, jobId, { status: 'waiting_batch' })
        await delay(deps.pollMs ?? 30_000, undefined, { signal: deps.signal }).catch(() => {})
        continue
      }
      if (deps.signal?.aborted || (await getSettings(db)).botPaused) return await updateJob(db, jobId, { status: 'pending' })

      if (!items.length) {
        const planned = await plan(deps, wallet, job, 0)
        if (planned === 'ready') continue
        if (planned === 'stopped') return await updateJob(db, jobId, { status: 'pending' })
        return await updateJob(db, jobId, planned)
      }

      const pending = items.filter((i) => i.status === 'pending')
      if (!pending.length) {
        // Al confirmarse costos menores que lo apartado, puede quedar saldo para el resto.
        if (deps.manualLoad && items.length < job.requested) {
          const more = await plan(deps, wallet, job, items.length)
          if (more === 'ready') continue
          if (more === 'stopped') return await updateJob(db, jobId, { status: 'pending' })
          limited = more.status === 'budget'
        }
        break
      }
      // Las reservas que sigan abiertas son de un proceso que se cortó a medias.
      for (const item of pending) {
        if (!item.spendId) continue
        // Al momento, se pide justo después de apartar: pudo cobrarse. Un lote sin marca de envío no salió.
        if (job.kind === 'search') await wallet.assumeCharged(item.spendId)
        else await wallet.release(item.spendId)
        await updateItem(db, item.id, { spendId: null })
      }

      const sent = job.kind === 'search'
        ? await createNow(deps, wallet, pending[0]!)
        : await submit(deps, wallet, jobId, pending)
      if (!sent) { limited = true; break }
    }
    await finish(db, jobId, limited)
  } catch (error) {
    // Con un lote enviado el trabajo sigue vivo: se recoge en otra corrida sin pagar de nuevo.
    const items = await loadItems(db, jobId)
    const waiting = items.some((i) => i.status === 'submitted') || await sendingAt()
    // Con saldo apartado queda abierto, para que otra corrida lo devuelva.
    const held = items.some((i) => i.status === 'pending' && i.spendId)
    await updateJob(db, jobId, { status: waiting ? 'waiting_batch' : held ? 'pending' : 'failed', error: (error as Error).message })
    throw error
  }
}

async function finish(db: Db, jobId: string, limited: boolean) {
  const [job] = await db.select().from(schema.generationJobs).where(eq(schema.generationJobs.id, jobId))
  const items = await loadItems(db, jobId)
  const has = (status: Item['status']) => items.some((i) => i.status === status)
  const cut = limited || job!.error === LIMIT_REACHED
  let status: Status
  // Para quien buscó, ver una imagen ya es un pedido cumplido.
  if (job!.kind === 'search' && has('done')) status = 'done'
  else if (cut) status = 'budget'
  else if (has('done')) status = 'done'
  else status = has('rejected') ? 'rejected' : 'failed'
  await updateJob(db, jobId, {
    status,
    error: status === 'budget' ? LIMIT_REACHED : status === 'done' ? null : items.find((i) => i.error)?.error ?? null,
  })
}

/** Decide los temas y guarda las ideas. Devuelve cómo cerrar el trabajo si no hay nada que crear. */
async function plan(
  deps: BotDeps, wallet: Wallet, job: Job, have: number,
): Promise<'ready' | 'stopped' | { status: Status; error: string | null }> {
  const { db, ai } = deps
  if (job.requested <= 0) return { status: 'done', error: null }
  const limit = { status: 'budget' as const, error: LIMIT_REACHED }
  const fits = await wallet.affordable(ai.estimateImageUsd(job.kind === 'search' ? 'now' : 'batch'))
  const missing = job.requested - have
  const count = Math.min(missing, fits)
  if (!count) return limit

  let topics: Topic[]
  if (job.kind === 'search') {
    const query = job.query ?? ''
    if (!(await ai.moderate({ text: query })).allowed) return { status: 'rejected', error: null }
    const categoryId = await categoryFor(db, ai, wallet, query)
    if (categoryId === null) return limit
    topics = Array.from({ length: count }, () => ({ categoryId, topic: query }))
  } else if (job.kind === 'load') {
    const active = new Set((await activeCategories(db)).map((c) => c.id))
    const ids = (job.query?.split(',') ?? TRIAL_CATEGORY_IDS).filter((id) => active.has(id))
    if (!ids.length) return { status: 'failed', error: 'No hay categorías activas entre las pedidas.' }
    topics = Array.from({ length: count }, (_, i) => ({ categoryId: ids[i % ids.length]! }))
  } else {
    topics = await chooseTopics(db, count, (topic) => categoryFor(db, ai, wallet, topic))
  }

  const written = await writeIdeas(deps, wallet, topics)
  // Cortado a medias no se guarda nada, para no quedarse con menos de lo pedido.
  if (deps.signal?.aborted) return 'stopped'
  if (!written.ideas.length) {
    if (written.limited) return limit
    return written.rejected
      ? { status: 'rejected', error: null }
      : { status: 'failed', error: written.error ?? 'No salieron ideas nuevas.' }
  }
  await db.insert(schema.generationItems)
    .values(written.ideas.map((i) => ({ ...i, jobId: job.id })))
  // La carga a mano vuelve a calcular después; las demás quedan recortadas desde aquí.
  if (!deps.manualLoad && (written.limited || count < missing)) await updateJob(db, job.id, { error: LIMIT_REACHED })
  return 'ready'
}

/** La categoría de la imagen más parecida a lo buscado. Null si no hay saldo. */
async function categoryFor(db: Db, ai: AiProvider, wallet: Wallet, query: string): Promise<string | null> {
  const embedded = await wallet.paid('embedding', ai.estimateEmbeddingUsd([query]), () => ai.embed([query]))
  if (!embedded) return null
  const { images, categories } = schema
  const [near] = await db.select({ id: images.categoryId }).from(images)
    .innerJoin(categories, and(eq(categories.id, images.categoryId), eq(categories.active, true)))
    .where(eq(images.status, 'published'))
    .orderBy(cosineDistance(images.embedding, embedded.vectors[0]!)).limit(1)
  const id = near?.id ?? (await activeCategories(db))[0]?.id
  if (!id) throw new Error('No hay categorías activas.')
  return id
}

/** Revisa la imagen y la publica. Todo junto, para que no se publique dos veces. */
async function publish(deps: BotDeps, item: Item, made: GeneratedImage) {
  const { db, ai, storage } = deps
  if (!(await ai.moderate({ image: made.image })).allowed) {
    return updateItem(db, item.id, { status: 'rejected', error: 'La imagen no pasó la revisión.' })
  }
  const idea = ideaSchema.parse(item.idea)
  await db.transaction(async (tx) => {
    // El vector ya se calculó con la idea: no se paga otra vez.
    const { id } = await ingestImage({ db: tx as unknown as Db, storage }, {
      buffer: made.image, idea, categoryId: item.categoryId, embedding: item.embedding, model: made.model, costUsd: made.costUsd,
    })
    await tx.update(schema.generationItems).set({ status: 'done', imageId: id, error: null })
      .where(eq(schema.generationItems.id, item.id))
  })
}

/** Crea una imagen al momento. Devuelve false si no hay saldo. */
async function createNow(deps: BotDeps, wallet: Wallet, item: Item): Promise<boolean> {
  const { db, ai } = deps
  if (item.attempts >= MAX_ATTEMPTS) {
    await updateItem(db, item.id, { status: 'failed' })
    return true
  }
  const reservation = await wallet.reserve('image', ai.estimateImageUsd('now'))
  if (!reservation) return false
  const attempts = item.attempts + 1
  await updateItem(db, item.id, { spendId: reservation.id, attempts })
  let made: GeneratedImage | undefined
  try {
    const idea = ideaSchema.parse(item.idea)
    made = await ai.generate({ prompt: idea.prompt, shape: idea.shape })
    await wallet.settle(reservation.id, made.costUsd)
    await publish(deps, item, made)
  } catch (error) {
    if (!made) await wallet.fail(reservation, error)
    const blocked = (error as { blocked?: boolean }).blocked
    await updateItem(db, item.id, {
      status: blocked ? 'rejected' : retryStatus(attempts), spendId: null, error: (error as Error).message,
    })
    deps.log?.(`Falló una imagen: ${(error as Error).message}`)
  }
  return true
}

/** Aparta saldo imagen por imagen y manda un lote con las que entren. Las demás van en el siguiente. Devuelve false si no entra ninguna. */
async function submit(deps: BotDeps, wallet: Wallet, jobId: string, waiting: Item[]): Promise<boolean> {
  const { db, ai } = deps
  const pending = waiting.slice(0, deps.maxBatch ?? MAX_BATCH)
  const batch: { item: Item; reservation: NonNullable<Awaited<ReturnType<Wallet['reserve']>>> }[] = []
  for (const item of pending) {
    if (item.attempts >= MAX_ATTEMPTS) {
      await updateItem(db, item.id, { status: 'failed' })
      continue
    }
    const reservation = await wallet.reserve('image', ai.estimateImageUsd('batch'))
    if (!reservation) break
    await updateItem(db, item.id, { spendId: reservation.id })
    batch.push({ item, reservation })
  }
  if (!batch.length) return pending.every((i) => i.attempts >= MAX_ATTEMPTS)

  const lines = batch.map(({ item }) => {
    const { prompt, shape } = ideaSchema.parse(item.idea)
    return { customId: item.id, prompt, shape }
  })
  const sendingAt = new Date()
  // Queda escrito antes de llamar: si la respuesta no llega, se busca el lote en vez de pagarlo otra vez.
  await updateJob(db, jobId, { sendingAt })
  let batchId: string
  try {
    ({ batchId } = await ai.submitBatch(lines, sendKey(jobId, sendingAt)))
  } catch (error) {
    deps.log?.(`No se pudo enviar el lote: ${(error as Error).message}`)
    if (error instanceof AiError && error.charge === 'unknown') return true
    await giveBack(db, wallet, jobId, batch.map(({ item, reservation }) => ({ ...item, spendId: reservation.id })), (error as Error).message)
    return true
  }
  await markSubmitted(db, jobId, batchId, batch.map(({ item }) => item))
  deps.log?.(`Lote enviado con ${batch.length} imágenes.`)
  return true
}

async function markSubmitted(db: Db, jobId: string, batchId: string, items: Item[]) {
  await db.transaction(async (tx) => {
    await tx.update(schema.generationJobs).set({ batchId, sendingAt: null, updatedAt: new Date() }).where(eq(schema.generationJobs.id, jobId))
    for (const item of items) {
      await tx.update(schema.generationItems).set({ status: 'submitted', attempts: item.attempts + 1 })
        .where(eq(schema.generationItems.id, item.id))
    }
  })
}

/** El lote no salió: devuelve lo apartado y cuenta el intento. */
async function giveBack(db: Db, wallet: Wallet, jobId: string, items: Item[], error: string) {
  for (const item of items) {
    await wallet.release(item.spendId)
    const attempts = item.attempts + 1
    await updateItem(db, item.id, { status: retryStatus(attempts), attempts, spendId: null, error })
  }
  await updateJob(db, jobId, { sendingAt: null })
}

/** Averigua si llegó un lote que quedó sin respuesta. Devuelve false si todavía no se sabe. */
async function resolveSending(deps: BotDeps, wallet: Wallet, jobId: string, sendingAt: Date, items: Item[]): Promise<boolean> {
  const { db, ai } = deps
  const held = items.filter((i) => i.status === 'pending' && i.spendId)
  let found: { batchId: string } | null
  try {
    found = await ai.findBatch(sendKey(jobId, sendingAt))
  } catch (error) {
    deps.log?.(`No se pudo consultar el lote: ${(error as Error).message}`)
    return false
  }
  if (found) {
    await markSubmitted(db, jobId, found.batchId, held)
    return true
  }
  // Uno recién creado puede tardar en aparecer.
  if (Date.now() - sendingAt.getTime() < (deps.sendGraceMs ?? SEND_GRACE_MS)) return false
  await giveBack(db, wallet, jobId, held, 'El lote no llegó a enviarse.')
  return true
}

/** Recoge un lote. Devuelve false si todavía no está. */
async function collect(deps: BotDeps, wallet: Wallet, jobId: string, submitted: Item[]): Promise<boolean> {
  const { db, ai } = deps
  const [job] = await db.select({ batchId: schema.generationJobs.batchId })
    .from(schema.generationJobs).where(eq(schema.generationJobs.id, jobId))
  const batch = await ai.readBatch(job!.batchId ?? '')
  if (batch.status === 'running') return false
  const results = new Map(batch.results.map((r) => [r.customId, r]))
  let unsaved: unknown

  for (const item of submitted) {
    const result = results.get(item.id)
    if (result?.ok) {
      await wallet.settle(item.spendId, result.costUsd)
      try {
        await publish(deps, item, result)
      } catch (error) {
        // La imagen ya está pagada: sigue en el lote para volver a guardarla sin pedirla otra vez.
        const tired = Date.now() - item.createdAt.getTime() > KEEP_TRYING_MS
        await updateItem(db, item.id, { status: tired ? 'failed' : 'submitted', error: (error as Error).message })
        if (!tired) unsaved ??= error
      }
      continue
    }
    // No salió: se libera lo apartado, salvo que se haya cobrado.
    if (result?.costUsd) await wallet.settle(item.spendId, result.costUsd)
    else if (item.spendId) await wallet.release(item.spendId)
    await updateItem(db, item.id, {
      status: result?.blocked ? 'rejected' : retryStatus(item.attempts),
      spendId: null,
      error: result?.error ?? 'El lote no entregó la imagen.',
    })
  }
  if (unsaved) throw unsaved
  return true
}

/** Trabajos del día o de carga que quedaron a medias, del más antiguo al más nuevo. */
export async function unfinishedBatchJobs(db: Db): Promise<string[]> {
  const jobs = schema.generationJobs
  const rows = await db.select({ id: jobs.id }).from(jobs).where(sql`${jobs.kind} in ('daily', 'load') and (
    ${jobs.status} in ('pending', 'waiting_batch')
    or (${jobs.status} = 'running' and ${jobs.updatedAt} < now() - interval '10 minutes'))`)
    .orderBy(asc(jobs.createdAt))
  return rows.map((r) => r.id)
}
