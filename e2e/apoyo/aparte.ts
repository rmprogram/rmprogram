import { execFileSync, spawn, type ChildProcess } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdtemp, rm } from 'node:fs/promises'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

/**
 * Una web entera para una sola prueba: base vacía, API que sirve la versión compilada y bot de mentira.
 * Sirve para tocar el límite de gasto o dejar la galería vacía sin afectar a las demás pruebas.
 */
export interface Aparte {
  url: string
  /** Da el rol de dueño a una cuenta de esta web. */
  hacerDueno(correo: string): void
  /** La creación diaria del bot, de principio a fin. */
  crear(): void
  apagar(): Promise<void>
}

const raiz = fileURLToPath(new URL('../../', import.meta.url))

const puertoLibre = () => new Promise<number>((listo, mal) => {
  const server = createServer().once('error', mal).listen(0, () => {
    const { port } = server.address() as { port: number }
    server.close(() => listo(port))
  })
})

const terminar = (proceso: ChildProcess) => new Promise<void>((listo) => {
  if (proceso.exitCode !== null) return listo()
  proceso.once('exit', () => listo())
  proceso.kill('SIGTERM')
  setTimeout(() => proceso.kill('SIGKILL'), 5000).unref()
})

function base(accion: 'crear' | 'borrar', prefijo: string): string {
  const modulo = pathToFileURL(join(raiz, 'packages/db/src/testing.ts')).href
  const guion = accion === 'crear'
    ? `const t = await import('${modulo}'); await t.prepareTemplate(); const b = await t.createTestDb(); await b.db.$client.end(); console.log(b.url)`
    : `const t = await import('${modulo}'); await t.dropTestDatabases()`
  return execFileSync('node', ['--import', 'tsx', '--input-type=module', '-e', guion], {
    cwd: raiz, encoding: 'utf8', env: { ...process.env, TEST_DB_PREFIX: prefijo },
  }).trim()
}

export async function webAparte(): Promise<Aparte> {
  if (!existsSync(join(raiz, 'apps/web/dist/index.html'))) execFileSync('pnpm', ['build'], { cwd: raiz })
  const prefijo = `e2e_${Math.random().toString(36).slice(2, 8)}`
  const puerto = await puertoLibre()
  const url = `http://localhost:${puerto}`
  const imagenes = await mkdtemp(join(tmpdir(), 'vizora-e2e-'))
  const env = {
    ...process.env, DATABASE_URL: base('crear', prefijo), PORT: String(puerto), WEB_PORT: String(puerto),
    PUBLIC_URL: url, TRUST_PROXY: 'true', MEDIA_DIR: imagenes, AI_PROVIDER: 'fake',
  }
  const encender = (parte: string, ...args: string[]) =>
    spawn('node', ['--import', 'tsx', ...args], { cwd: join(raiz, parte), env, stdio: 'ignore' })
  const procesos = [encender('apps/api', 'src/index.ts'), encender('apps/bot', 'src/cli.ts', 'worker')]

  const apagar = async () => {
    await Promise.all(procesos.map(terminar))
    base('borrar', prefijo)
    await rm(imagenes, { recursive: true, force: true })
  }
  for (let i = 0; ; i++) {
    if (await fetch(`${url}/api/me`).then((r) => r.ok, () => false)) break
    if (i === 100) { await apagar(); throw new Error('La web aparte no encendió.') }
    await new Promise((r) => setTimeout(r, 200))
  }
  const crear = () => void execFileSync('node', ['--import', 'tsx', 'src/cli.ts', 'daily'], { cwd: join(raiz, 'apps/bot'), env })
  return { url, crear, apagar, hacerDueno: (correo) => void execFileSync('pnpm', ['owner:grant', correo], { cwd: raiz, env }) }
}
