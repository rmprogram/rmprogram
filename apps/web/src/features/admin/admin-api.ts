import type {
  AdminCategory, AdminImages, AdminReports, AdminSettings, AdminStats, AdminSummary, ImageStatus,
} from '@vizora/shared'
import { request } from '../../lib/http.ts'
import { keys, queryClient } from '../../lib/query.ts'

const id = encodeURIComponent

export type ImageFilters = { status: string; category: string }

export const adminApi = {
  summary: () => request<AdminSummary>('GET', '/admin/summary'),
  /** Los días se cuentan con la hora de este aparato. */
  stats: () => request<AdminStats>('GET', `/admin/stats?zona=${id(Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC')}`),
  saveSettings: (patch: Partial<AdminSettings>) => request<AdminSettings>('PUT', '/admin/settings', { json: patch }),
  images: ({ status, category }: ImageFilters, offset: number) => {
    const params = new URLSearchParams({ offset: String(offset) })
    if (status) params.set('status', status)
    if (category) params.set('category', category)
    return request<AdminImages>('GET', `/admin/images?${params}`)
  },
  setStatus: (imageId: string, status: Extract<ImageStatus, 'published' | 'hidden'>) =>
    request<unknown>('PATCH', `/admin/images/${id(imageId)}`, { json: { status } }),
  reports: () => request<AdminReports>('GET', '/admin/reports'),
  resolve: (imageId: string, action: 'keep' | 'hide') =>
    request<unknown>('POST', `/admin/reports/${id(imageId)}/resolve`, { json: { action } }),
  createCategory: (name: string) => request<AdminCategory>('POST', '/admin/categories', { json: { name } }),
  updateCategory: (categoryId: string, patch: { name?: string; active?: boolean; position?: number }) =>
    request<AdminCategory>('PATCH', `/admin/categories/${id(categoryId)}`, { json: patch }),
}

export const panelKeys = {
  all: ['panel'] as const,
  summary: ['panel', 'resumen'] as const,
  stats: ['panel', 'estadisticas'] as const,
  images: (filters: ImageFilters) => ['panel', 'imagenes', filters] as const,
  reports: ['panel', 'reportes'] as const,
}

/** Lo que cambia en el panel también cambia lo que se ve fuera de él. */
export async function refresh(): Promise<void> {
  void queryClient.invalidateQueries({ queryKey: keys.categories })
  for (const list of ['imagen', 'buscar', 'parecidas']) void queryClient.invalidateQueries({ queryKey: [list] })
  await queryClient.invalidateQueries({ queryKey: panelKeys.all })
}
