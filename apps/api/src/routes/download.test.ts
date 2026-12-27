import type { ApiErrorBody } from '@vizora/shared'
import { schema } from '@vizora/db'
import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, expect, test } from 'vitest'
import { createTestApp, insertImages } from '../testing.ts'
import { fileName } from './download.ts'

let t: Awaited<ReturnType<typeof createTestApp>>
// Bytes cualquiera: la ruta no debe tocarlos.
const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 1, 2, 255, 254, 10, 13])
const jpg = Buffer.from([0xff, 0xd8, 0xff, 3, 2, 1, 0])
beforeAll(async () => { t = await createTestApp() })
afterAll(() => t.close())

async function add(title: string, data: Buffer, categoryId = 'autos', [extension, mime] = ['png', 'image/png']) {
  const [id] = await insertImages(t.db, [{ title, categoryId }])
  const key = `original/${id}.${extension}`
  await t.storage.put(key, data, mime!)
  await t.db.insert(schema.imageFiles).values({ imageId: id!, variant: 'original', key, mime: mime!, width: 1, height: 1, bytes: data.length })
  return id!
}

test('entrega el original byte a byte, con nombre legible y sin tildes', async () => {
  const id = await add('Dormitorio cálido minimalista', png)
  const r = await t.visitor().get(`/images/${id}/download`)
  expect(r.status).toBe(200)
  expect(r.headers.get('content-type')).toBe('image/png')
  expect(r.headers.get('content-disposition')).toBe('attachment; filename="dormitorio-calido-minimalista.png"')
  expect(r.headers.get('content-length')).toBe(String(png.length))
  expect(r.headers.get('access-control-expose-headers')).toContain('content-disposition')
  expect(Buffer.from(await r.arrayBuffer()).equals(png)).toBe(true)
  // Esta ruta corre antes de identificar al visitante y no cuenta nada.
  expect(r.headers.get('x-viewer-id')).toBeNull()
  expect(await t.db.select().from(schema.events)).toHaveLength(0)
})

test('conserva el tipo y la extensión reales', async () => {
  const id = await add('Auto rojo', jpg, 'autos', ['jpg', 'image/jpeg'])
  const r = await t.visitor().get(`/images/${id}/download`)
  expect(r.headers.get('content-type')).toBe('image/jpeg')
  expect(r.headers.get('content-disposition')).toBe('attachment; filename="auto-rojo.jpg"')
})

test('el nombre no lleva signos, tiene límite de largo y un respaldo', () => {
  expect(fileName('  ¡Niño & "piñata"!  ', 'png')).toBe('nino-pinata.png')
  expect(fileName('"><script>/../', 'png')).toBe('script.png')
  expect(fileName('🌸🌸', 'webp')).toBe('imagen.webp')
  const long = fileName('palabra '.repeat(60), 'png')
  expect(long.length).toBeLessThanOrEqual(84)
  expect(long).not.toContain('-.png')
})

test('con la categoría apagada, quien la guardó todavía puede bajarla', async () => {
  const off = await add('De categoría apagada', png, 'unas')
  await t.db.update(schema.categories).set({ active: false }).where(eq(schema.categories.id, 'unas'))
  expect((await t.visitor().get(`/images/${off}/download`)).status).toBe(200)
})

test('oculta o inexistente dan 404', async () => {
  const [hidden] = await insertImages(t.db, [{ title: 'Oculta', categoryId: 'autos', status: 'hidden' }])
  for (const id of [hidden, 'no-existe']) {
    const r = await t.visitor().get(`/images/${id}/download`)
    expect(r.status).toBe(404)
    expect((await r.json() as ApiErrorBody).error.message).toBe('Esta imagen ya no está disponible.')
  }
})
