import { sql } from 'drizzle-orm'
import {
  bigint, boolean, customType, doublePrecision, index, integer, jsonb, numeric, pgTable, primaryKey,
  text, timestamp, uniqueIndex, uuid, vector,
} from 'drizzle-orm/pg-core'

export const EMBEDDING_DIMENSIONS = 1536

const tsvector = customType<{ data: string }>({ dataType: () => 'tsvector' })
const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
const at = (name: string) => timestamp(name, { withTimezone: true })
const usd = (name: string) => numeric(name, { precision: 12, scale: 6, mode: 'number' })

/**
 * Todas las tablas llevan seguridad por filas y ninguna regla: solo entra el dueño de la base, que es el servidor.
 * Supabase publica por internet las que no la tengan, y aquí hay cuentas y sesiones.
 */
const table = ((...args: Parameters<typeof pgTable>) => pgTable(...args).enableRLS()) as typeof pgTable

// Cuentas (Better Auth)
export const user = table('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('email_verified').notNull().default(false),
  image: text('image'),
  role: text('role', { enum: ['user', 'owner'] }).notNull().default('user'),
  createdAt: createdAt(),
  updatedAt: at('updated_at').notNull().defaultNow(),
})
export const session = table('session', {
  id: text('id').primaryKey(),
  token: text('token').notNull().unique(),
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  expiresAt: at('expires_at').notNull(),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  createdAt: createdAt(),
  updatedAt: at('updated_at').notNull().defaultNow(),
}, (t) => [index('session_user_idx').on(t.userId)])
export const account = table('account', {
  id: text('id').primaryKey(),
  accountId: text('account_id').notNull(),
  providerId: text('provider_id').notNull(),
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  accessToken: text('access_token'),
  refreshToken: text('refresh_token'),
  idToken: text('id_token'),
  accessTokenExpiresAt: at('access_token_expires_at'),
  refreshTokenExpiresAt: at('refresh_token_expires_at'),
  scope: text('scope'),
  password: text('password'),
  createdAt: createdAt(),
  updatedAt: at('updated_at').notNull().defaultNow(),
}, (t) => [index('account_user_idx').on(t.userId)])
export const verification = table('verification', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: at('expires_at').notNull(),
  createdAt: createdAt(),
  updatedAt: at('updated_at').notNull().defaultNow(),
}, (t) => [index('verification_identifier_idx').on(t.identifier)])
export const rateLimit = table('rate_limit', {
  id: text('id').primaryKey(),
  key: text('key').notNull().unique(),
  count: integer('count').notNull(),
  lastRequest: bigint('last_request', { mode: 'number' }).notNull(),
})

/** Cada persona que entra, con o sin cuenta. Los gustos cuelgan de aquí. */
export const viewers = table('viewers', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: text('user_id').unique().references(() => user.id, { onDelete: 'cascade' }),
  topics: text('topics').array().notNull().default(sql`'{}'::text[]`),
  createdAt: createdAt(),
})

/** Cada vez que alguien entra. Seguir en la página o volver enseguida alarga la misma. */
export const visits = table('visits', {
  id: uuid('id').primaryKey().defaultRandom(),
  viewerId: uuid('viewer_id').notNull().references(() => viewers.id, { onDelete: 'cascade' }),
  source: text('source', { enum: ['web', 'app'] }).notNull(),
  startedAt: at('started_at').notNull().defaultNow(),
  lastSeenAt: at('last_seen_at').notNull().defaultNow(),
}, (t) => [index('visits_started_idx').on(t.startedAt), index('visits_viewer_idx').on(t.viewerId, t.lastSeenAt)])

export const categories = table('categories', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  position: integer('position').notNull().default(0),
  active: boolean('active').notNull().default(true),
  createdAt: createdAt(),
})

export const images = table('images', {
  id: text('id').primaryKey(),
  categoryId: text('category_id').notNull().references(() => categories.id),
  title: text('title').notNull(),
  description: text('description').notNull(),
  alt: text('alt').notNull(),
  prompt: text('prompt').notNull(),
  tags: text('tags').array().notNull().default(sql`'{}'::text[]`),
  shape: text('shape', { enum: ['portrait', 'square', 'landscape'] }).notNull(),
  width: integer('width').notNull(),
  height: integer('height').notNull(),
  color: text('color').notNull(),
  embedding: vector('embedding', { dimensions: EMBEDDING_DIMENSIONS }).notNull(),
  /** `review`: la creó el bot y espera el visto bueno del dueño. */
  status: text('status', { enum: ['review', 'published', 'hidden', 'rejected'] }).notNull().default('published'),
  isDemo: boolean('is_demo').notNull().default(false),
  model: text('model').notNull(),
  costUsd: usd('cost_usd').notNull().default(0),
  popularity: doublePrecision('popularity').notNull().default(0),
  createdAt: createdAt(),
  search: tsvector('search').generatedAlwaysAs(sql`vizora_search_vector(title, description, tags)`),
}, (t) => [
  index('images_search_idx').using('gin', t.search),
  index('images_embedding_idx').using('hnsw', t.embedding.op('vector_cosine_ops')),
  index('images_category_idx').on(t.categoryId, t.status, t.createdAt),
  index('images_popularity_idx').on(t.status, t.popularity),
])

export const imageFiles = table('image_files', {
  imageId: text('image_id').notNull().references(() => images.id, { onDelete: 'cascade' }),
  variant: text('variant', { enum: ['original', 'w320', 'w640', 'w1080'] }).notNull(),
  key: text('key').notNull(),
  mime: text('mime').notNull(),
  width: integer('width').notNull(),
  height: integer('height').notNull(),
  bytes: integer('bytes').notNull(),
}, (t) => [primaryKey({ columns: [t.imageId, t.variant] })])

export const favorites = table('favorites', {
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  imageId: text('image_id').notNull().references(() => images.id, { onDelete: 'cascade' }),
  createdAt: createdAt(),
}, (t) => [primaryKey({ columns: [t.userId, t.imageId] }), index('favorites_recent_idx').on(t.userId, t.createdAt)])

export const events = table('events', {
  id: uuid('id').primaryKey().defaultRandom(),
  viewerId: uuid('viewer_id').notNull().references(() => viewers.id, { onDelete: 'cascade' }),
  kind: text('kind', { enum: ['save', 'download', 'share', 'search', 'open'] }).notNull(),
  imageId: text('image_id').references(() => images.id, { onDelete: 'cascade' }),
  categoryId: text('category_id').references(() => categories.id),
  points: doublePrecision('points').notNull(),
  createdAt: createdAt(),
}, (t) => [index('events_viewer_idx').on(t.viewerId, t.createdAt)])

export const impressions = table('impressions', {
  viewerId: uuid('viewer_id').notNull().references(() => viewers.id, { onDelete: 'cascade' }),
  imageId: text('image_id').notNull().references(() => images.id, { onDelete: 'cascade' }),
  seenAt: at('seen_at').notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.viewerId, t.imageId] }), index('impressions_seen_idx').on(t.viewerId, t.seenAt)])

export const searches = table('searches', {
  id: uuid('id').primaryKey().defaultRandom(),
  viewerId: uuid('viewer_id').references(() => viewers.id, { onDelete: 'cascade' }),
  query: text('query').notNull(),
  /** Sin tildes, en minúsculas y sin espacios sobrantes. */
  normalized: text('normalized').notNull(),
  results: integer('results').notNull(),
  createdAt: createdAt(),
}, (t) => [index('searches_normalized_idx').on(t.normalized, t.createdAt)])

export const generationJobs = table('generation_jobs', {
  id: uuid('id').primaryKey().defaultRandom(),
  /** `search` y `requestedBy` son de cuando la gente podía pedir imágenes. Ya no se usan; quedan por el historial. */
  kind: text('kind', { enum: ['daily', 'search', 'load', 'compare'] }).notNull(),
  status: text('status', {
    enum: ['pending', 'running', 'waiting_batch', 'done', 'failed', 'rejected', 'budget'],
  }).notNull().default('pending'),
  query: text('query'),
  requestedBy: text('requested_by').references(() => user.id, { onDelete: 'set null' }),
  batchId: text('batch_id'),
  /** Cuándo se empezó a enviar un lote del que aún no hay respuesta. */
  sendingAt: at('sending_at'),
  requested: integer('requested').notNull().default(0),
  error: text('error'),
  createdAt: createdAt(),
  updatedAt: at('updated_at').notNull().defaultNow(),
}, (t) => [
  index('jobs_status_idx').on(t.status, t.createdAt),
  index('jobs_requested_by_idx').on(t.requestedBy, t.createdAt),
])

export const spend = table('spend', {
  id: uuid('id').primaryKey().defaultRandom(),
  jobId: uuid('job_id').references(() => generationJobs.id, { onDelete: 'set null' }),
  kind: text('kind', { enum: ['image', 'text', 'embedding'] }).notNull(),
  status: text('status', { enum: ['reserved', 'settled', 'released'] }).notNull().default('reserved'),
  amountUsd: usd('amount_usd').notNull(),
  createdAt: createdAt(),
}, (t) => [index('spend_created_idx').on(t.createdAt)])

/** Cada imagen pedida dentro de un trabajo. Permite retomar sin cobrar dos veces. */
export const generationItems = table('generation_items', {
  id: uuid('id').primaryKey().defaultRandom(),
  jobId: uuid('job_id').notNull().references(() => generationJobs.id, { onDelete: 'cascade' }),
  categoryId: text('category_id').notNull().references(() => categories.id),
  idea: jsonb('idea').notNull(),
  embedding: vector('embedding', { dimensions: EMBEDDING_DIMENSIONS }).notNull(),
  status: text('status', { enum: ['pending', 'submitted', 'done', 'failed', 'rejected'] }).notNull().default('pending'),
  attempts: integer('attempts').notNull().default(0),
  spendId: uuid('spend_id').references(() => spend.id, { onDelete: 'set null' }),
  imageId: text('image_id').references(() => images.id, { onDelete: 'set null' }),
  error: text('error'),
  createdAt: createdAt(),
}, (t) => [index('items_job_idx').on(t.jobId, t.status)])

export const settings = table('settings', {
  key: text('key').primaryKey(),
  value: jsonb('value').notNull(),
  updatedAt: at('updated_at').notNull().defaultNow(),
})

export const reports = table('reports', {
  id: uuid('id').primaryKey().defaultRandom(),
  imageId: text('image_id').notNull().references(() => images.id, { onDelete: 'cascade' }),
  viewerId: uuid('viewer_id').notNull().references(() => viewers.id, { onDelete: 'cascade' }),
  reason: text('reason').notNull(),
  createdAt: createdAt(),
  resolvedAt: at('resolved_at'),
}, (t) => [
  uniqueIndex('reports_once_idx').on(t.imageId, t.viewerId),
  index('reports_open_idx').on(t.resolvedAt, t.createdAt),
])
