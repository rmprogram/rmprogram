import { schema, type Db } from '@vizora/db'
import type { Storage } from '@vizora/media'
import type { ImageCard } from '@vizora/shared'
import { and, eq, inArray } from 'drizzle-orm'

/** Convierte identificadores en tarjetas. Conserva el orden y omite las que no están publicadas. */
export async function toCards(
  db: Db, storage: Storage, imageIds: string[], userId: string | null,
): Promise<ImageCard[]> {
  if (!imageIds.length) return []
  const { images, imageFiles, favorites } = schema
  const [rows, files, saved] = await Promise.all([
    db.select({
      id: images.id, title: images.title, alt: images.alt, width: images.width, height: images.height, color: images.color,
    }).from(images).where(and(inArray(images.id, imageIds), eq(images.status, 'published'))),
    db.select({ imageId: imageFiles.imageId, variant: imageFiles.variant, key: imageFiles.key })
      .from(imageFiles).where(inArray(imageFiles.imageId, imageIds)),
    userId
      ? db.select({ imageId: favorites.imageId }).from(favorites)
        .where(and(eq(favorites.userId, userId), inArray(favorites.imageId, imageIds)))
      : [],
  ])
  const byId = new Map(rows.map((r) => [r.id, r]))
  const urls = new Map(files.map((f) => [`${f.imageId}/${f.variant}`, storage.url(f.key)]))
  const savedIds = new Set(saved.map((s) => s.imageId))
  return imageIds.flatMap((id) => {
    const row = byId.get(id)
    if (!row) return []
    const url = (variant: string) => urls.get(`${id}/${variant}`) ?? ''
    return [{ ...row, src: { w320: url('w320'), w640: url('w640'), w1080: url('w1080') }, saved: savedIds.has(id) }]
  })
}
