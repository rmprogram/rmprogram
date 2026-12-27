import { z } from 'zod'

export const EVENT_POINTS = { save: 5, download: 4, share: 4, search: 3, open: 1 } as const
export type EventKind = keyof typeof EVENT_POINTS
export const HALF_LIFE_DAYS = 14

export const FEED_PAGE_SIZE = 20
export const SEARCH_CREATE_THRESHOLD = 12
export const CREATIONS_PER_DAY = 3
export const IMAGES_PER_CREATION = 2
export const MAX_QUERY_LENGTH = 100
export const MIN_TOPICS = 3
export const REPORTS_TO_HIDE = 3

export const VIEWER_HEADER = 'x-viewer-id'

export const imageCardSchema = z.object({
  id: z.string(),
  title: z.string(),
  alt: z.string(),
  width: z.number().int(),
  height: z.number().int(),
  /** Color dominante en hexadecimal, para reservar el espacio antes de cargar. */
  color: z.string(),
  src: z.object({ w320: z.string(), w640: z.string(), w1080: z.string() }),
  saved: z.boolean(),
})
export type ImageCard = z.infer<typeof imageCardSchema>

export const categoryRefSchema = z.object({ id: z.string(), name: z.string() })
export type CategoryRef = z.infer<typeof categoryRefSchema>

export const imageDetailSchema = imageCardSchema.extend({
  description: z.string(),
  tags: z.array(z.string()),
  category: categoryRefSchema,
  downloadUrl: z.string(),
  shareUrl: z.string(),
  createdAt: z.string(),
})
export type ImageDetail = z.infer<typeof imageDetailSchema>

export const sessionUserSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  role: z.enum(['user', 'owner']),
})
export type SessionUser = z.infer<typeof sessionUserSchema>

export const meSchema = z.object({
  viewerId: z.string(),
  user: sessionUserSchema.nullable(),
  topics: z.array(z.string()),
})
export type Me = z.infer<typeof meSchema>

const imageId = z.string().min(1).max(40)

export const topicsInputSchema = z.object({ topics: z.array(z.string().max(60)).max(60) })

export const categoryItemSchema = categoryRefSchema.extend({ cover: imageCardSchema.nullable() })
export type CategoryItem = z.infer<typeof categoryItemSchema>
export const categoriesSchema = z.object({ items: z.array(categoryItemSchema) })

export const feedInputSchema = z.object({
  limit: z.number().int().min(1).max(40).default(FEED_PAGE_SIZE),
  category: z.string().max(60).optional(),
  /** Imágenes ya cargadas en esta visita. */
  exclude: z.array(imageId).max(1000).default([]),
  /** Mostradas hace poco, de la más antigua a la más nueva: solo vuelven cuando no queda otra cosa. */
  shown: z.array(imageId).max(1000).default([]),
})
export type FeedInput = z.input<typeof feedInputSchema>
export const feedSchema = z.object({
  items: z.array(imageCardSchema),
  /** Verdadero cuando ya no quedan nuevas y se repiten las más antiguas. */
  repeated: z.boolean(),
})
export type Feed = z.infer<typeof feedSchema>

export const impressionsInputSchema = z.object({ imageIds: z.array(imageId).min(1).max(100) })
export const eventInputSchema = z.object({
  kind: z.enum(['open', 'download', 'share']),
  imageId,
})
export type EventInput = z.infer<typeof eventInputSchema>

export const pageSchema = z.object({
  items: z.array(imageCardSchema),
  nextOffset: z.number().int().nullable(),
})
export type Page = z.infer<typeof pageSchema>

export const searchResultSchema = pageSchema.extend({ canCreate: z.boolean() })
export type SearchResult = z.infer<typeof searchResultSchema>
export const suggestionsSchema = z.object({ items: z.array(z.string()) })

export const creationStatusSchema = z.enum(['pending', 'running', 'done', 'failed', 'rejected', 'budget'])
export type CreationStatus = z.infer<typeof creationStatusSchema>
export const creationInputSchema = z.object({ query: z.string().trim().min(2).max(MAX_QUERY_LENGTH) })
export const creationSchema = z.object({
  id: z.string(),
  status: creationStatusSchema,
  items: z.array(imageCardSchema),
  message: z.string().nullable(),
})
export type Creation = z.infer<typeof creationSchema>

export const favoritesSchema = z.object({
  items: z.array(imageCardSchema),
  nextCursor: z.string().nullable(),
})
export type Favorites = z.infer<typeof favoritesSchema>
/** Lo guardado de un mismo tema, con hasta tres imágenes de portada. */
export const boardsSchema = z.object({
  items: z.array(categoryRefSchema.extend({ count: z.number().int(), savedAt: z.string(), covers: z.array(imageCardSchema) })),
})
export type Board = z.infer<typeof boardsSchema>['items'][number]
export const savedSchema = z.object({ saved: z.boolean() })

export const reportReasonSchema = z.enum(['ofensiva', 'sexual', 'violenta', 'persona-real', 'marca', 'otra'])
export type ReportReason = z.infer<typeof reportReasonSchema>
export const reportInputSchema = z.object({ reason: reportReasonSchema })

export const errorSchema = z.object({ error: z.object({ code: z.string(), message: z.string() }) })
export type ApiErrorBody = z.infer<typeof errorSchema>
