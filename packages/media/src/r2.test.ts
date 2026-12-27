import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeEach, expect, test } from 'vitest'
import { createStorage } from './index.ts'

// Un almacenamiento S3 de mentira, para ver qué se manda por la red.
const files = new Map<string, { data: Buffer; mime: string }>()
let signed: string[] = []
let failure: { status: number; code: string } | undefined
const server = createServer(async (req, res) => {
  signed.push(req.headers.authorization ?? '')
  const chunks: Buffer[] = []
  for await (const chunk of req) chunks.push(chunk as Buffer)
  if (failure) return res.writeHead(failure.status).end(`<Error><Code>${failure.code}</Code><Key>secreta</Key></Error>`)
  const key = req.url!
  if (!key.startsWith('/fotos/')) return res.writeHead(404).end('<Error><Code>NoSuchBucket</Code></Error>')
  if (req.method === 'PUT') files.set(key, { data: Buffer.concat(chunks), mime: req.headers['content-type']! })
  if (req.method === 'DELETE') files.delete(key)
  const file = files.get(key)
  if (req.method === 'GET' && !file) return res.writeHead(404).end('<Error><Code>NoSuchKey</Code></Error>')
  return res.writeHead(200, { 'content-type': file?.mime ?? 'text/plain' }).end(req.method === 'GET' ? file!.data : '')
})
await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
afterAll(() => new Promise((done) => server.close(done)))
beforeEach(() => { files.clear(); signed = []; failure = undefined })

const env = {
  R2_ENDPOINT: `http://127.0.0.1:${(server.address() as AddressInfo).port}/fotos`, R2_BUCKET: 'fotos',
  R2_ACCESS_KEY_ID: 'id', R2_SECRET_ACCESS_KEY: 'secreto-de-prueba', PUBLIC_URL: 'https://ejemplo.test/',
}

test('guarda, lee y borra, con la firma y sin mandar el secreto', async () => {
  const storage = createStorage(env)
  await storage.put('w320/abc.webp', Buffer.from('foto'), 'image/webp')
  expect([...files.keys()]).toEqual(['/fotos/w320/abc.webp'])
  expect(await storage.get('w320/abc.webp')).toEqual({ data: Buffer.from('foto'), mime: 'image/webp' })
  await storage.delete('w320/abc.webp')
  expect(await storage.get('w320/abc.webp')).toBeNull()
  expect(signed.every((s) => /^AWS4-HMAC-SHA256 Credential=id\/\d+\/auto\/s3\//.test(s))).toBe(true)
  expect(signed.join()).not.toContain('secreto')
  expect(storage.url('w320/abc.webp')).toBe('https://ejemplo.test/files/w320/abc.webp')
})

test('una falla se cuenta con su código y sin el detalle', async () => {
  failure = { status: 403, code: 'SignatureDoesNotMatch' }
  const error = await createStorage(env).get('a.webp').catch((e: Error) => e) as Error
  expect(error.message).toBe('R2 no pudo leer el archivo: 403 SignatureDoesNotMatch')
})

test('si el bucket no existe, guardar falla', async () => {
  await expect(createStorage({ ...env, R2_BUCKET: 'otro' }).put('a.webp', Buffer.from('x'), 'image/webp')).rejects.toThrow('"otro"')
})

test('sin variables usa la carpeta local y con algunas dice cuáles faltan', () => {
  expect(createStorage({}).url('a.webp')).toBe('/files/a.webp')
  expect(() => createStorage({ R2_BUCKET: 'fotos', R2_ENDPOINT: 'https://x.test' })).toThrow('R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY')
})
