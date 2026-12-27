import type * as shared from '@vizora/shared'

/*
 * Constantes del contrato que usa la web. En `@vizora/shared` viven junto a los esquemas,
 * e importarlas de ahí metería zod (unos 22 kB) en el paquete inicial.
 * El tipo es el valor exacto: si el contrato cambia, esto deja de compilar.
 */
export const VIEWER_HEADER: typeof shared.VIEWER_HEADER = 'x-viewer-id'
export const MAX_QUERY_LENGTH: typeof shared.MAX_QUERY_LENGTH = 100
export const MIN_TOPICS: typeof shared.MIN_TOPICS = 3
export const IMAGES_PER_CREATION: typeof shared.IMAGES_PER_CREATION = 2
export const CREATIONS_PER_DAY: typeof shared.CREATIONS_PER_DAY = 3
export const REPORTS_TO_HIDE: typeof shared.REPORTS_TO_HIDE = 3
