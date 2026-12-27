import { AwsClient } from 'aws4fetch'
import type { Storage } from './storage.ts'

export type R2Options = { endpoint: string; bucket: string; accessKeyId: string; secretAccessKey: string }

/** Guarda en Cloudflare R2, o en cualquier almacenamiento compatible con S3. El bucket se queda privado. */
export function createR2Storage(options: R2Options, baseUrl = '/files'): Storage {
  const { bucket, accessKeyId, secretAccessKey } = options
  // Cloudflare muestra la dirección con el bucket al final: aquí solo sirve el servidor.
  const root = `${new URL(options.endpoint).origin}/${encodeURIComponent(bucket)}`
  const client = new AwsClient({ accessKeyId, secretAccessKey, service: 's3', region: 'auto', retries: 3 })
  const urlOf = (key: string) => `${root}/${key.split('/').map(encodeURIComponent).join('/')}`

  async function send(action: string, key: string, init: { method: string; body?: Uint8Array<ArrayBuffer>; headers?: Record<string, string> }) {
    const response = await client.fetch(urlOf(key), { ...init, signal: AbortSignal.timeout(60_000) })
    if (response.ok || response.status === 404) return response
    // Solo el código: la respuesta puede repetir datos de la firma.
    const code = /<Code>(\w+)<\/Code>/.exec(await response.text())?.[1] ?? ''
    throw new Error(`R2 no pudo ${action} el archivo: ${response.status} ${code}`.trim())
  }

  return {
    async put(key, data, mime) {
      const response = await send('guardar', key, { method: 'PUT', body: new Uint8Array(data), headers: { 'content-type': mime } })
      if (!response.ok) throw new Error(`R2 no encontró el bucket "${bucket}".`)
    },
    async get(key) {
      const response = await send('leer', key, { method: 'GET' })
      if (response.status === 404) {
        await response.body?.cancel()
        return null
      }
      return {
        data: Buffer.from(await response.arrayBuffer()),
        mime: response.headers.get('content-type') ?? 'application/octet-stream',
      }
    },
    url: (key) => `${baseUrl}/${key}`,
    async delete(key) {
      await (await send('borrar', key, { method: 'DELETE' })).body?.cancel()
    },
  }
}
