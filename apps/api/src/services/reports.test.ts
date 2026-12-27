import { schema } from '@vizora/db'
import type { AdminReports } from '@vizora/shared'
import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, expect, test } from 'vitest'
import { createHttpApp } from '../testing-auth.ts'
import { insertImages, insertUser } from '../testing.ts'

let t: Awaited<ReturnType<typeof createHttpApp>>
let owner: ReturnType<typeof t.as>
beforeAll(async () => {
  t = await createHttpApp()
  owner = t.as(await insertUser(t.db, 'owner'))
})
afterAll(() => t.close())

const newImage = async () => (await insertImages(t.db, [{ title: 'Reportada', categoryId: 'autos' }]))[0]!
const statusOf = async (id: string) =>
  (await t.db.select({ status: schema.images.status }).from(schema.images).where(eq(schema.images.id, id)))[0]!.status
const report = (client: ReturnType<typeof t.browser>, id: string, reason = 'ofensiva') =>
  client.post(`/images/${id}/report`, { reason })
const pending = async () => (await (await owner.get('/admin/reports')).json() as AdminReports).items
const resolve = (id: string, action: string) => owner.post(`/admin/reports/${id}/resolve`, { action })

test('el tercer visitante distinto oculta la imagen', async () => {
  const id = await newImage()
  for (const reason of ['ofensiva', 'sexual']) expect((await report(t.browser(), id, reason)).status).toBe(204)
  expect(await statusOf(id)).toBe('published')
  expect((await report(t.browser(), id, 'sexual')).status).toBe(204)
  expect(await statusOf(id)).toBe('hidden')

  const [item] = (await pending()).filter((r) => r.imageId === id)
  expect(item).toMatchObject({ total: 3, status: 'hidden', title: 'Reportada' })
  expect(item!.reasons).toEqual([{ reason: 'sexual', count: 2 }, { reason: 'ofensiva', count: 1 }])
})

test('tres reportes de la misma persona cuentan uno', async () => {
  const id = await newImage()
  const person = t.browser()
  for (let i = 0; i < 3; i++) expect((await report(person, id)).status).toBe(204)
  expect(await statusOf(id)).toBe('published')
  expect((await pending()).find((r) => r.imageId === id)!.total).toBe(1)
})

test('tres visitantes desde una misma dirección no la ocultan; los reportes sí llegan', async () => {
  const id = await newImage()
  for (let i = 0; i < 4; i++) expect((await report(t.browser({ ip: '190.1.1.1' }), id)).status).toBe(204)
  expect(await statusOf(id)).toBe('published')
  expect((await pending()).find((r) => r.imageId === id)!.total).toBe(4)
  // En IPv6 una casa tiene un bloque entero: cambiar el final no la vuelve otra.
  const other = await newImage()
  for (let i = 1; i <= 4; i++) await report(t.browser({ ip: `2800:aa:bb:cc::${i}` }), other)
  expect(await statusOf(other)).toBe('published')
  // Con dos direcciones más ya son tres.
  await report(t.browser(), id)
  expect(await statusOf(id)).toBe('published')
  await report(t.browser(), id)
  expect(await statusOf(id)).toBe('hidden')
  // La dirección no queda escrita en ningún lado.
  const stored = JSON.stringify(await t.db.select().from(schema.settings)) + JSON.stringify(await t.db.select().from(schema.reports))
  expect(stored).not.toMatch(/190\.1\.1\.1|2800:aa|10\.0\./)
})

test('tres a la vez también la ocultan', async () => {
  const id = await newImage()
  await Promise.all([1, 2, 3].map(() => report(t.browser(), id)))
  expect(await statusOf(id)).toBe('hidden')
})

test('"Mantener" la vuelve a publicar y los reportes viejos no la ocultan otra vez', async () => {
  const id = await newImage()
  const first = [t.browser(), t.browser(), t.browser()]
  for (const person of first) await report(person, id)
  expect((await resolve(id, 'keep')).status).toBe(200)
  expect(await statusOf(id)).toBe('published')
  expect((await pending()).some((r) => r.imageId === id)).toBe(false)

  for (const person of first) expect((await report(person, id)).status).toBe(204)
  await report(t.browser(), id)
  await report(t.browser(), id)
  expect(await statusOf(id)).toBe('published')
  expect((await pending()).find((r) => r.imageId === id)!.total).toBe(2)
  await report(t.browser(), id)
  expect(await statusOf(id)).toBe('hidden')
})

test('"Ocultar" la deja oculta y cierra los reportes', async () => {
  const id = await newImage()
  await report(t.browser(), id)
  expect((await resolve(id, 'hide')).status).toBe(200)
  expect(await statusOf(id)).toBe('hidden')
  expect((await pending()).some((r) => r.imageId === id)).toBe(false)
  expect((await resolve('nada', 'hide')).status).toBe(404)
  expect((await resolve(id, 'borrar')).status).toBe(400)
})

test('volver a publicar desde la cuadrícula también cierra los reportes', async () => {
  const id = await newImage()
  for (let i = 0; i < 3; i++) await report(t.browser(), id)
  await owner.patch(`/admin/images/${id}`, { status: 'published' })
  await report(t.browser(), id)
  expect(await statusOf(id)).toBe('published')
})

test('una imagen inexistente u oculta da 404 y un motivo inventado 400', async () => {
  const person = t.browser()
  expect((await report(person, 'no-existe')).status).toBe(404)
  expect((await report(person, 'x'.repeat(200))).status).toBe(404)
  expect((await report(person, '%00')).status).toBe(404)
  const [hidden] = await insertImages(t.db, [{ title: 'Oculta', categoryId: 'autos', status: 'hidden' }])
  expect((await report(person, hidden!)).status).toBe(404)
  expect((await report(person, await newImage(), 'porque sí')).status).toBe(400)
})

test('cada persona puede reportar 10 imágenes por hora', async () => {
  const ids = await insertImages(t.db, Array.from({ length: 11 }, (_, i) => ({ title: `Tope ${i}`, categoryId: 'autos' })))
  const person = t.browser()
  for (const id of ids.slice(0, 10)) expect((await report(person, id)).status).toBe(204)
  expect((await report(person, ids[10]!)).status).toBe(429)
  // Repetir uno ya hecho no es un reporte nuevo.
  expect((await report(person, ids[0]!)).status).toBe(204)
})
