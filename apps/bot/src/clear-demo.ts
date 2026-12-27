import { schema, type Db } from '@vizora/db'
import type { Storage } from '@vizora/media'
import { eq } from 'drizzle-orm'

/** Borra solo las imágenes de muestra. Primero los archivos: si se corta, otra corrida termina. */
export async function clearDemo({ db, storage }: { db: Db; storage: Storage }): Promise<number> {
  const { images, imageFiles } = schema
  const files = await db.select({ key: imageFiles.key }).from(imageFiles)
    .innerJoin(images, eq(images.id, imageFiles.imageId)).where(eq(images.isDemo, true))
  for (let i = 0; i < files.length; i += 20) {
    await Promise.all(files.slice(i, i + 20).map(({ key }) => storage.delete(key)))
  }
  return (await db.delete(images).where(eq(images.isDemo, true)).returning({ id: images.id })).length
}
