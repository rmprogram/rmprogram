import { serveStatic } from '@hono/node-server/serve-static'
import { repoRoot } from '@vizora/db'
import { Hono } from 'hono'
import { existsSync, readFileSync } from 'node:fs'
import { relative } from 'node:path'
import type { Deps } from '../context.ts'

const dist = `${repoRoot}apps/web/dist`

/** Sirve la web ya compilada. En desarrollo la sirve Vite. */
export function pageRoutes(_deps: Deps) {
  const app = new Hono()
  if (!existsSync(`${dist}/index.html`)) return app
  const index = readFileSync(`${dist}/index.html`, 'utf8')
  return app
    .use('*', serveStatic({ root: relative(process.cwd(), dist) || '.', index: '' }))
    .get('*', (c) => c.html(index))
}
