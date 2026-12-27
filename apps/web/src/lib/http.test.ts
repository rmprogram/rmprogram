import { afterEach, beforeEach, expect, test, vi } from 'vitest'

const ok = (body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json', ...headers } })

let http: typeof import('./http.ts')
const fetchMock = vi.fn<typeof fetch>()

beforeEach(async () => {
  vi.resetModules()
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
  http = await import('./http.ts')
})
afterEach(() => vi.unstubAllGlobals())

const sentViewer = (call: number) => new Headers(fetchMock.mock.calls[call]![1]!.headers).get('x-viewer-id')

test('las primeras peticiones esperan a /me una sola vez y comparten visitante', async () => {
  fetchMock.mockImplementation(async (url) => String(url).endsWith('/me')
    ? ok({ viewerId: 'v1', user: null, topics: [] }, { 'x-viewer-id': 'v1' })
    : ok({ items: [] }, { 'x-viewer-id': 'v1' }))
  await Promise.all([http.request('GET', '/a'), http.request('GET', '/b'), http.start()])
  expect(fetchMock.mock.calls.map(([url]) => url)).toEqual(['/api/me', '/api/a', '/api/b'])
  expect(sentViewer(0)).toBeNull()
  expect(sentViewer(1)).toBe('v1')
  expect(sentViewer(2)).toBe('v1')
})

test('usa siempre el último visitante que devolvió el servidor', async () => {
  fetchMock.mockResolvedValueOnce(ok({}, { 'x-viewer-id': 'v1' }))
  fetchMock.mockResolvedValueOnce(ok({}, { 'x-viewer-id': 'v2' }))
  fetchMock.mockResolvedValueOnce(ok({}))
  await http.request('GET', '/a')
  await http.request('GET', '/b')
  expect(sentViewer(2)).toBe('v2')
})

test('si /me falla, la siguiente petición lo vuelve a intentar', async () => {
  fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
  await expect(http.request('GET', '/a')).rejects.toMatchObject({ code: 'sin-conexion' })
  fetchMock.mockImplementation(async () => ok({ listo: true }))
  await expect(http.request('GET', '/a')).resolves.toEqual({ listo: true })
})

test('muestra el mensaje de la API y uno general si la respuesta no se entiende', async () => {
  fetchMock.mockResolvedValueOnce(ok({}))
  fetchMock.mockResolvedValueOnce(new Response(
    JSON.stringify({ error: { code: 'limite', message: 'Ya pediste 3 hoy.' } }), { status: 429 }))
  await expect(http.request('POST', '/creations', { json: { query: 'x' } })).rejects
    .toMatchObject({ status: 429, code: 'limite', message: 'Ya pediste 3 hoy.' })
  fetchMock.mockResolvedValueOnce(new Response('<html>', { status: 502 }))
  await expect(http.request('GET', '/a')).rejects
    .toMatchObject({ status: 502, message: 'Algo falló de nuestro lado. Inténtalo otra vez.' })
})

test('una respuesta 204 no intenta leer contenido', async () => {
  fetchMock.mockResolvedValueOnce(ok({}))
  fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }))
  await expect(http.request('POST', '/events', { json: {} })).resolves.toBeUndefined()
})
