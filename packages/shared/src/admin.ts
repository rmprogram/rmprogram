/** Contratos del panel del dueño. */
import { z } from 'zod'
import type { ReportReason } from './schemas.ts'

export const MAX_LIMIT_USD = 500
export const ADMIN_PAGE_SIZE = 24
export const MAX_CATEGORY_NAME = 40

const limit = z.number().min(0).max(MAX_LIMIT_USD)
export const settingsInputSchema = z.object({ monthlyLimitUsd: limit, dailyLimitUsd: limit, botPaused: z.boolean() })
  .partial().refine((v) => Object.keys(v).length > 0)

/** `review`: la creó el bot y nadie la ve hasta que el dueño la publique. */
export const imageStatusSchema = z.enum(['review', 'published', 'hidden', 'rejected'])
export type ImageStatus = z.infer<typeof imageStatusSchema>
export const adminImagesQuerySchema = z.object({
  status: imageStatusSchema.optional(),
  category: z.string().max(60).optional(),
  offset: z.coerce.number().int().min(0).default(0),
  limit: z.coerce.number().int().min(1).max(60).default(ADMIN_PAGE_SIZE),
})
export const adminImageInputSchema = z.object({ status: imageStatusSchema.extract(['published', 'hidden']) })
export const resolveInputSchema = z.object({ action: z.enum(['keep', 'hide']) })

const categoryName = z.string().trim().min(1).max(MAX_CATEGORY_NAME)
export const categoryInputSchema = z.object({ name: categoryName })
export const categoryPatchSchema = z.object({
  name: categoryName,
  active: z.boolean(),
  /** Lugar en la lista, contando desde 0. */
  position: z.number().int().min(0),
}).partial().refine((v) => Object.keys(v).length > 0)

export type AdminSettings = {
  monthlyLimitUsd: number
  dailyLimitUsd: number
  botPaused: boolean
  /** El límite es el total de la prueba. Termina al subirlo. */
  trial: boolean
}
/** Lo apartado es para llamadas en marcha; lo confirmado ya se cobró. */
export type SpendSplit = { settledUsd: number; reservedUsd: number }
export type BotStop = 'paused' | 'zero' | 'month' | 'day'
/** `search` son pedidos de cuando la gente podía pedir imágenes: ya no se crean, pero quedan en el historial. */
export type JobKind = 'daily' | 'search' | 'load' | 'compare'
export type JobStatus = 'pending' | 'running' | 'waiting_batch' | 'done' | 'failed' | 'rejected' | 'budget'

export type AdminJob = {
  id: string
  kind: JobKind
  status: JobStatus
  /** Texto buscado, o las categorías de una carga. Nunca quién lo pidió. */
  query: string | null
  requested: number
  made: number
  costUsd: number
  error: string | null
  createdAt: string
}
export type AdminCategory = { id: string; name: string; active: boolean; published: number; hidden: number; review: number }
export type AdminSummary = {
  settings: AdminSettings
  /** `period` es el mes o, mientras dure, toda la prueba. */
  spend: { today: SpendSplit; period: SpendSplit }
  stopped: BotStop | null
  jobs: AdminJob[]
  categories: AdminCategory[]
  openReports: number
  /** Imágenes que esperan el visto bueno. */
  toReview: number
}

export const visitInputSchema = z.object({ from: z.enum(['web', 'app']) })
/** Los días se cuentan con la hora de quien mira el panel. */
export const statsQuerySchema = z.object({ zona: z.string().max(64).default('UTC') })
export const STATS_DAYS = 30

export type Entries = { people: number; visits: number }
/** Nunca incluye al dueño ni a los robots. */
export type AdminStats = {
  zone: string
  /** Primera entrada contada. Nulo si todavía no hay ninguna. */
  since: string | null
  totals: { today: Entries; week: Entries; month: Entries; all: Entries }
  /** Los últimos 30, del más viejo a hoy. `day` es AAAA-MM-DD. */
  days: (Entries & { day: string })[]
  /** De las personas de esos 30 días, cuántas usaron la app. */
  app: number
  actions: { open: number; save: number; download: number; share: number; search: number; accounts: number }
  /** `results`: cuántas imágenes salieron la última vez. */
  searches: { query: string; people: number; results: number }[]
  images: { id: string; title: string; alt: string; color: string; thumb: string; total: number }[]
}

export type AdminImage = {
  id: string
  title: string
  alt: string
  color: string
  thumb: string
  /** Copia grande, para mirarla bien antes de publicar. */
  large: string
  status: ImageStatus
  category: { id: string; name: string }
  costUsd: number
  createdAt: string
}
export type AdminImages = { items: AdminImage[]; total: number; nextOffset: number | null }

export type AdminReport = {
  imageId: string
  title: string
  alt: string
  color: string
  thumb: string
  status: ImageStatus
  total: number
  reasons: { reason: ReportReason; count: number }[]
}
export type AdminReports = { items: AdminReport[] }
