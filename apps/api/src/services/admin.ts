import { normalizeText, type AiProvider } from '@vizora/ai'
import { DEFAULT_SETTINGS, getSettings, getSpend, schema, updateSettings, type Db, type DbOrTx, type Settings } from '@vizora/db'
import type { Storage } from '@vizora/media'
import type {
  AdminCategory, AdminImages, AdminJob, AdminReport, AdminSummary, BotStop, ImageStatus, ReportReason, SpendSplit,
} from '@vizora/shared'
import { alias } from 'drizzle-orm/pg-core'
import { and, asc, count, desc, eq, gte, inArray, isNull, ne, sql } from 'drizzle-orm'
import { panelUrl } from './preview.ts'
import { closeReports } from './reports.ts'

const { images, imageFiles, categories, generationJobs: jobs, generationItems: items, spend, reports } = schema

const RECENT_JOBS = 20
const MAX_REPORTED = 100
const SETTINGS_LOCK = 727_005
const CATEGORIES_LOCK = 727_006

export async function summary(db: Db, ai: AiProvider): Promise<AdminSummary> {
  const now = new Date()
  const settings = await getSettings(db)
  const [total, reserved, recent, list, [open]] = await Promise.all([
    getSpend(db, now),
    reservedSpend(db, now, settings.trial),
    recentJobs(db),
    listCategories(db),
    db.select({ total: sql<number>`count(distinct ${reports.imageId})::int` }).from(reports).where(isNull(reports.resolvedAt)),
  ])
  const split = (all: number, held: number): SpendSplit => ({ settledUsd: Math.max(0, all - held), reservedUsd: held })
  return {
    settings,
    spend: { today: split(total.todayUsd, reserved.todayUsd), period: split(total.countedUsd, reserved.countedUsd) },
    stopped: stopReason(settings, total, ai.estimateImageUsd('batch')),
    jobs: recent,
    categories: list,
    openReports: open!.total,
    toReview: list.reduce((sum, c) => sum + c.review, 0),
  }
}

/** Igual que `reserveSpend`: se frena cuando ya no cabe ni una imagen más. */
function stopReason(settings: Settings, used: { todayUsd: number; countedUsd: number }, imageUsd: number): BotStop | null {
  const full = (spent: number, limit: number) => limit <= 0 || spent + imageUsd > limit + 1e-9
  if (settings.botPaused) return 'paused'
  if (settings.monthlyLimitUsd <= 0) return 'zero'
  if (full(used.countedUsd, settings.monthlyLimitUsd)) return 'month'
  return full(used.todayUsd, settings.dailyLimitUsd) ? 'day' : null
}

async function reservedSpend(db: Db, now: Date, trial: boolean) {
  const day = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
  const month = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))
  const [row] = await db.select({
    today: sql<string>`coalesce(sum(${spend.amountUsd}) filter (where ${gte(spend.createdAt, day)}), 0)`,
    counted: sql<string>`coalesce(sum(${spend.amountUsd}), 0)`,
  }).from(spend).where(and(eq(spend.status, 'reserved'), trial ? undefined : gte(spend.createdAt, month)))
  return { todayUsd: Number(row!.today), countedUsd: Number(row!.counted) }
}

/** Los errores vienen de servicios y de la base: se quita todo lo que pueda ser una clave o un dato de alguien. */
function safeError(error: string | null): string | null {
  if (!error) return null
  if (error.startsWith('Failed query')) return 'Error de la base de datos. El detalle está en el registro del servidor.'
  return error
    .replace(/\b(sk|Bearer)[-\s][\w*.-]+/g, '[clave]')
    .replace(/[^\s@]+@[^\s@]+\.\w+/g, '[correo]')
    .slice(0, 300)
}

async function recentJobs(db: Db): Promise<AdminJob[]> {
  const rows = await db.select({
    id: jobs.id, kind: jobs.kind, status: jobs.status, query: jobs.query,
    requested: jobs.requested, error: jobs.error, createdAt: jobs.createdAt,
  }).from(jobs).orderBy(desc(jobs.createdAt), desc(jobs.id)).limit(RECENT_JOBS)
  if (!rows.length) return []
  const ids = rows.map((r) => r.id)
  const [costs, done, names] = await Promise.all([
    db.select({ jobId: spend.jobId, usd: sql<string>`sum(${spend.amountUsd})` }).from(spend)
      .where(and(inArray(spend.jobId, ids), ne(spend.status, 'released'))).groupBy(spend.jobId),
    db.select({ jobId: items.jobId, total: count() }).from(items)
      .where(and(inArray(items.jobId, ids), eq(items.status, 'done'))).groupBy(items.jobId),
    db.select({ id: categories.id, name: categories.name }).from(categories),
  ])
  const costOf = new Map(costs.map((r) => [r.jobId, Number(r.usd)]))
  const doneOf = new Map(done.map((r) => [r.jobId, r.total]))
  const nameOf = new Map(names.map((r) => [r.id, r.name]))
  const shownQuery = (kind: AdminJob['kind'], query: string | null) => {
    if (kind === 'search') return query
    // En una carga, `query` lleva los identificadores de las categorías.
    if (kind === 'load') return query?.split(',').map((id) => nameOf.get(id) ?? id).join(', ') ?? null
    return null
  }
  return rows.map((r) => ({
    ...r,
    query: shownQuery(r.kind, r.query),
    made: doneOf.get(r.id) ?? 0,
    costUsd: costOf.get(r.id) ?? 0,
    error: safeError(r.error),
    createdAt: r.createdAt.toISOString(),
  }))
}

export async function listCategories(db: DbOrTx): Promise<AdminCategory[]> {
  return db.select({
    id: categories.id, name: categories.name, active: categories.active,
    published: sql<number>`(count(*) filter (where ${images.status} = 'published'))::int`,
    hidden: sql<number>`(count(*) filter (where ${images.status} = 'hidden'))::int`,
    review: sql<number>`(count(*) filter (where ${images.status} = 'review'))::int`,
  }).from(categories).leftJoin(images, eq(images.categoryId, categories.id))
    .groupBy(categories.id).orderBy(asc(categories.position), asc(categories.id))
}

/** Devuelve null si los límites quedarían al revés. */
export async function saveSettings(db: Db, patch: Partial<Settings>): Promise<Settings | null> {
  return db.transaction(async (tx) => {
    // Dos cambios a la vez no deben dejar el día por encima del mes.
    await tx.execute(sql`select pg_advisory_xact_lock(${SETTINGS_LOCK})`)
    const next = { ...(await getSettings(tx)), ...patch }
    // Subir el límite es el visto bueno del dueño: desde ahí es mensual.
    if (next.monthlyLimitUsd > DEFAULT_SETTINGS.monthlyLimitUsd) next.trial = false
    return next.dailyLimitUsd > next.monthlyLimitUsd ? null : updateSettings(tx, next)
  })
}

const thumbOf = and(eq(imageFiles.imageId, images.id), eq(imageFiles.variant, 'w320'))
const largeFile = alias(imageFiles, 'large_file')
const card = {
  id: images.id, title: images.title, alt: images.alt, color: images.color, status: images.status, key: imageFiles.key,
}

export type PanelDeps = { db: Db; storage: Storage; secret: string }

export async function listImages(
  { db, storage, secret }: PanelDeps,
  { status, category, offset, limit }: { status?: ImageStatus; category?: string; offset: number; limit: number },
): Promise<AdminImages> {
  const where = and(
    status ? eq(images.status, status) : undefined,
    category ? eq(images.categoryId, category) : undefined,
  )
  const [rows, [all]] = await Promise.all([
    db.select({
      ...card, largeKey: largeFile.key, costUsd: images.costUsd, createdAt: images.createdAt,
      categoryId: categories.id, categoryName: categories.name,
    }).from(images)
      .innerJoin(categories, eq(categories.id, images.categoryId))
      .leftJoin(imageFiles, thumbOf)
      .leftJoin(largeFile, and(eq(largeFile.imageId, images.id), eq(largeFile.variant, 'w1080')))
      .where(where).orderBy(desc(images.createdAt), asc(images.id)).limit(limit).offset(offset),
    db.select({ total: count() }).from(images).where(where),
  ])
  return {
    items: rows.map(({ key, largeKey, categoryId, categoryName, createdAt, ...row }) => ({
      ...row,
      thumb: panelUrl(storage, secret, { ...row, key }),
      large: panelUrl(storage, secret, { ...row, key: largeKey }),
      category: { id: categoryId, name: categoryName },
      createdAt: createdAt.toISOString(),
    })),
    total: all!.total,
    nextOffset: offset + rows.length < all!.total ? offset + rows.length : null,
  }
}

export type StatusResult = 'ok' | 'no-existe' | 'rechazada'

/** Oculta o publica. En los dos casos el dueño ya la revisó, así que sus reportes se cierran. La que estrena sale como nueva. */
export async function setImageStatus(db: Db, id: string, status: 'published' | 'hidden'): Promise<StatusResult> {
  return db.transaction(async (tx) => {
    const [image] = await tx.select({ status: images.status }).from(images).where(eq(images.id, id)).for('no key update')
    if (!image) return 'no-existe'
    // Lo que no pasó el filtro no se publica desde aquí.
    if (image.status === 'rejected' && status === 'published') return 'rechazada'
    const debut = image.status === 'review' && status === 'published'
    await tx.update(images).set({ status, ...(debut && { createdAt: new Date() }) }).where(eq(images.id, id))
    await closeReports(tx, id)
    return 'ok'
  })
}

export async function listReports({ db, storage, secret }: PanelDeps): Promise<AdminReport[]> {
  const total = sql<number>`count(*)::int`
  const rows = await db.select({ ...card, total }).from(reports)
    .innerJoin(images, eq(images.id, reports.imageId))
    .leftJoin(imageFiles, thumbOf)
    .where(isNull(reports.resolvedAt))
    .groupBy(images.id, imageFiles.key)
    .orderBy(desc(total), desc(sql`max(${reports.createdAt})`), asc(images.id))
    .limit(MAX_REPORTED)
  if (!rows.length) return []
  const reasons = await db.select({ imageId: reports.imageId, reason: reports.reason, count: total }).from(reports)
    .where(and(isNull(reports.resolvedAt), inArray(reports.imageId, rows.map((r) => r.id))))
    .groupBy(reports.imageId, reports.reason).orderBy(desc(total), asc(reports.reason))
  return rows.map(({ id, key, ...row }) => ({
    ...row,
    imageId: id,
    thumb: panelUrl(storage, secret, { id, status: row.status, key }),
    reasons: reasons.filter((r) => r.imageId === id).map((r) => ({ reason: r.reason as ReportReason, count: r.count })),
  }))
}

/** "Niñez y Diseño" → "ninez-y-diseno". Vacío si no queda ninguna letra ni número. */
export const slug = (name: string) => normalizeText(name).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')

export type CategoryResult = AdminCategory | 'sin-letras' | 'repetida' | 'no-existe'

const lockCategories = (tx: DbOrTx) => tx.execute(sql`select pg_advisory_xact_lock(${CATEGORIES_LOCK})`)
const ordered = (tx: DbOrTx) => tx.select({ id: categories.id, name: categories.name, position: categories.position })
  .from(categories).orderBy(asc(categories.position), asc(categories.id))

export async function createCategory(db: Db, name: string): Promise<CategoryResult> {
  const base = slug(name)
  if (!base) return 'sin-letras'
  return db.transaction(async (tx) => {
    await lockCategories(tx)
    const all = await ordered(tx)
    if (all.some((c) => slug(c.name) === base)) return 'repetida'
    // Una renombrada conserva su identificador viejo: se busca el siguiente libre.
    const taken = new Set(all.map((c) => c.id))
    let id = base
    for (let n = 2; taken.has(id); n++) id = `${base}-${n}`
    const position = Math.max(-1, ...all.map((c) => c.position)) + 1
    await tx.insert(categories).values({ id, name, position })
    return { id, name, active: true, published: 0, hidden: 0, review: 0 }
  })
}

export async function updateCategory(
  db: Db, id: string, patch: { name?: string; active?: boolean; position?: number },
): Promise<CategoryResult> {
  const { name, active, position } = patch
  if (name !== undefined && !slug(name)) return 'sin-letras'
  return db.transaction(async (tx) => {
    await lockCategories(tx)
    const all = await ordered(tx)
    const current = all.find((c) => c.id === id)
    if (!current) return 'no-existe'
    if (name !== undefined && all.some((c) => c.id !== id && slug(c.name) === slug(name))) return 'repetida'
    if (name !== undefined || active !== undefined) {
      await tx.update(categories).set({ name, active }).where(eq(categories.id, id))
    }
    if (position !== undefined) {
      const rest = all.filter((c) => c.id !== id)
      rest.splice(position, 0, current)
      for (const [index, c] of rest.entries()) {
        await tx.update(categories).set({ position: index }).where(eq(categories.id, c.id))
      }
    }
    return (await listCategories(tx)).find((c) => c.id === id)!
  })
}
