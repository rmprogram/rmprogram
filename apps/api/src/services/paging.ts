import { FEED_PAGE_SIZE } from '@vizora/shared'
import { z } from 'zod'

export const pageQuerySchema = z.object({
  offset: z.coerce.number().int().min(0).default(0),
  limit: z.coerce.number().int().min(1).max(40).default(FEED_PAGE_SIZE),
})

export const nextOffset = (offset: number, limit: number, total: number) => (offset + limit < total ? offset + limit : null)
