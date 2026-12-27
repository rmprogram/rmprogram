import { schema, type Db, type DbOrTx } from '@vizora/db'
import { REPORTS_TO_HIDE, type ReportReason } from '@vizora/shared'
import { and, count, eq, gt, isNull, sql } from 'drizzle-orm'
import { createHmac } from 'node:crypto'
import { ensureViewer } from './viewer.ts'

export const REPORTS_PER_HOUR = 10

const { images, reports, settings } = schema

/** Fila de `settings` con las redes que reportaron una imagen desde la última revisión. */
const networksKey = (imageId: string) => `reportes:${imageId}`

/** En IPv6 cada casa recibe un bloque /64: se cuenta el bloque, no cada dirección. */
export function network(ip: string): string {
  const mapped = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i)
  if (mapped) return mapped[1]!
  if (!ip.includes(':')) return ip
  const [head = '', tail] = ip.toLowerCase().split('::')
  const first = head ? head.split(':') : []
  const last = tail ? tail.split(':') : []
  const groups = tail === undefined ? first : [...first, ...Array<string>(Math.max(0, 8 - first.length - last.length)).fill('0'), ...last]
  return groups.slice(0, 4).map((g) => parseInt(g, 16).toString(16)).join(':')
}

/** Huella de la red en el día. Sin el secreto no se puede volver a la dirección, y cambia cada día. */
export function networkHash(secret: string, ip: string | undefined, now = new Date()): string {
  const day = now.toISOString().slice(0, 10)
  return createHmac('sha256', secret).update(`reporte|${day}|${network(ip ?? '')}`).digest('base64url').slice(0, 22)
}

export type ReportResult = 'ok' | 'no-existe' | 'demasiados'

export async function reportImage(
  db: Db, { imageId, viewerId, reason, net }: { imageId: string; viewerId: string; reason: ReportReason; net: string },
): Promise<ReportResult> {
  // Un identificador que no puede existir ni siquiera llega a la base.
  if (!/^[\w-]{1,40}$/.test(imageId)) return 'no-existe'
  return db.transaction(async (tx) => {
    // Los reportes de una persona van de a uno, para que varios juntos no salten el tope.
    await tx.execute(sql`select pg_advisory_xact_lock(727004, hashtext(${viewerId}))`)
    // Y los de una imagen también: dos terceros a la vez no se verían entre sí.
    const [image] = await tx.select({ status: images.status }).from(images).where(eq(images.id, imageId)).for('no key update')
    if (!image) return 'no-existe'
    const [repeated] = await tx.select({ id: reports.id }).from(reports)
      .where(and(eq(reports.imageId, imageId), eq(reports.viewerId, viewerId)))
    if (repeated) return 'ok'
    if (image.status !== 'published') return 'no-existe'
    const [recent] = await tx.select({ total: count() }).from(reports)
      .where(and(eq(reports.viewerId, viewerId), gt(reports.createdAt, sql`now() - interval '1 hour'`)))
    if (recent!.total >= REPORTS_PER_HOUR) return 'demasiados'

    await ensureViewer(tx, viewerId)
    await tx.insert(reports).values({ imageId, viewerId, reason })
    const networks = await addNetwork(tx, imageId, net)
    const [open] = await tx.select({ total: count() }).from(reports)
      .where(and(eq(reports.imageId, imageId), isNull(reports.resolvedAt)))
    // Tres visitantes es fácil de fingir desde un solo lugar: además se piden tres redes.
    if (open!.total >= REPORTS_TO_HIDE && networks >= REPORTS_TO_HIDE) {
      await tx.update(images).set({ status: 'hidden' }).where(eq(images.id, imageId))
    }
    return 'ok'
  })
}

/** Suma la red si es nueva y devuelve cuántas van. No guarda más de las que hacen falta. */
async function addNetwork(tx: DbOrTx, imageId: string, net: string): Promise<number> {
  const key = networksKey(imageId)
  const [row] = await tx.select({ value: settings.value }).from(settings).where(eq(settings.key, key))
  const known = (row?.value as string[] | undefined) ?? []
  if (known.includes(net) || known.length >= REPORTS_TO_HIDE) return known.length
  const value = [...known, net]
  await tx.insert(settings).values({ key, value })
    .onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: new Date() } })
  return value.length
}

/** El dueño ya decidió: los reportes de antes dejan de contar. */
export async function closeReports(tx: DbOrTx, imageId: string): Promise<void> {
  await tx.update(reports).set({ resolvedAt: new Date() })
    .where(and(eq(reports.imageId, imageId), isNull(reports.resolvedAt)))
  await tx.delete(settings).where(eq(settings.key, networksKey(imageId)))
}
