import { VIEWER_HEADER, type ApiErrorBody } from '@vizora/shared'
import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { compress } from 'hono/compress'
import { cors } from 'hono/cors'
import { HTTPException } from 'hono/http-exception'
import { secureHeaders } from 'hono/secure-headers'
import { ApiError, createRouter, identify, type Deps } from './context.ts'
import { adminRoutes } from './routes/admin.ts'
import { authRoutes } from './routes/auth.ts'
import { categoryRoutes } from './routes/categories.ts'
import { downloadRoutes } from './routes/download.ts'
import { favoriteRoutes } from './routes/favorites.ts'
import { feedRoutes } from './routes/feed.ts'
import { fileRoutes } from './routes/files.ts'
import { imageRoutes } from './routes/images.ts'
import { meRoutes } from './routes/me.ts'
import { pageRoutes } from './routes/pages.ts'
import { reportRoutes } from './routes/reports.ts'
import { searchRoutes } from './routes/search.ts'
import { similarRoutes } from './routes/similar.ts'
import { visitRoutes } from './routes/visits.ts'

/** Direcciones desde las que llama la app instalada en el teléfono. */
export const APP_ORIGINS = ['https://localhost', 'capacitor://localhost']

const body = (code: string, message: string): ApiErrorBody => ({ error: { code, message } })

export function createApp(deps: Deps) {
  const api = createRouter()
    .use(bodyLimit({ maxSize: 100 * 1024 }))
    // Estas dos no necesitan saber quién las pide.
    .route('/', authRoutes(deps))
    .route('/', downloadRoutes(deps))
    .use(identify(deps))
    .route('/', meRoutes(deps))
    .route('/', visitRoutes(deps))
    .route('/', categoryRoutes(deps))
    .route('/', feedRoutes(deps))
    .route('/', similarRoutes(deps))
    .route('/', reportRoutes(deps))
    .route('/', imageRoutes(deps))
    .route('/', searchRoutes(deps))
    .route('/', favoriteRoutes(deps))
    .route('/', adminRoutes(deps))
    .all('*', () => { throw new ApiError(404, 'no-existe', 'No encontramos lo que buscas.') })

  const app = new Hono()
  app.use(compress())
  // PostgreSQL no admite el carácter nulo: ninguna dirección válida lo lleva.
  app.use(async (c, next) => {
    if (new URL(c.req.url).pathname.includes('%00')) throw new ApiError(404, 'no-existe', 'No encontramos lo que buscas.')
    await next()
  })
  app.use(secureHeaders({
    crossOriginResourcePolicy: 'cross-origin',
    // A otros sitios les llega el dominio y nada más. Google lo usa para saber dónde sale cada anuncio.
    referrerPolicy: 'strict-origin-when-cross-origin',
  }))
  app.use(cors({
    origin: APP_ORIGINS, credentials: true,
    allowHeaders: ['content-type', 'authorization', VIEWER_HEADER],
    exposeHeaders: [VIEWER_HEADER, 'set-auth-token', 'content-disposition'],
  }))
  app.onError((error, c) => {
    if (error instanceof ApiError) return c.json(body(error.code, error.message), error.status)
    if (error instanceof HTTPException && error.status < 500) {
      return c.json(body('datos-invalidos', 'Revisa los datos e inténtalo otra vez.'), error.status)
    }
    console.error(error)
    return c.json(body('error', 'Algo falló de nuestro lado. Inténtalo otra vez.'), 500)
  })
  app.route('/api', api)
  app.route('/files', fileRoutes(deps))
  app.route('/', pageRoutes(deps))
  return app
}
