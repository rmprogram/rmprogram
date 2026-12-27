import type {
  Board, CategoryItem, Creation, EventInput, Favorites, Feed, FeedInput, ImageDetail, Me, Page, ReportReason, SearchResult,
} from '@vizora/shared'
import { request, restart, start } from './http.ts'

type Abort = { signal?: AbortSignal }
/** Un tema o un texto. Sin nada, todo lo guardado. */
export type FavoritesFilter = { categoria?: string; q?: string }

const id = encodeURIComponent
const query = (values: Record<string, string | number | null | undefined>) => {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(values)) if (value != null) params.set(key, String(value))
  return params.size ? `?${params}` : ''
}

/** Todas las rutas de la API, con los tipos de los contratos comunes. */
export const api = {
  me: start,
  refreshMe: restart,
  /** Renueva la sesión. Es la única ruta que lo hace. */
  renewSession: () => request<unknown>('GET', '/auth/get-session'),
  setTopics: (topics: string[]) => request<Me>('PUT', '/me/topics', { json: { topics } }),
  categories: () => request<{ items: CategoryItem[] }>('GET', '/categories'),
  feed: (input: FeedInput) => request<Feed>('POST', '/feed', { json: input }),
  impressions: (imageIds: string[], keepalive = false) =>
    request<void>('POST', '/impressions', { json: { imageIds }, keepalive }),
  event: (kind: EventInput['kind'], imageId: string) =>
    request<void>('POST', '/events', { json: { kind, imageId }, keepalive: true }),
  image: (imageId: string, { signal }: Abort = {}) => request<ImageDetail>('GET', `/images/${id(imageId)}`, { signal }),
  similar: (imageId: string, offset: number, { signal }: Abort = {}) =>
    request<Page>('GET', `/images/${id(imageId)}/similar${query({ offset })}`, { signal }),
  report: (imageId: string, reason: ReportReason) =>
    request<void>('POST', `/images/${id(imageId)}/report`, { json: { reason } }),
  search: (q: string, offset: number, { signal }: Abort = {}) =>
    request<SearchResult>('GET', `/search${query({ q, offset })}`, { signal }),
  suggestions: (q: string, { signal }: Abort = {}) =>
    request<{ items: string[] }>('GET', `/search/suggestions${query({ q })}`, { signal }),
  create: (text: string) => request<Pick<Creation, 'id' | 'status'>>('POST', '/creations', { json: { query: text } }),
  creation: (creationId: string, { signal }: Abort = {}) =>
    request<Creation>('GET', `/creations/${id(creationId)}`, { signal }),
  favorites: (filter: FavoritesFilter & { cursor: string | null }, { signal }: Abort = {}) =>
    request<Favorites>('GET', `/favorites${query(filter)}`, { signal }),
  boards: ({ signal }: Abort = {}) => request<{ items: Board[] }>('GET', '/favorites/boards', { signal }),
  setFavorite: (imageId: string, saved: boolean) =>
    request<{ saved: boolean }>(saved ? 'PUT' : 'DELETE', `/favorites/${id(imageId)}`),
}
