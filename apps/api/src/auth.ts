import { newId, schema } from '@vizora/db'
import { brand } from '@vizora/shared'
import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { createAuthMiddleware } from 'better-auth/api'
import { bearer } from 'better-auth/plugins'
import { eq } from 'drizzle-orm'
import { APP_ORIGINS } from './app.ts'
import type { Deps } from './context.ts'
import { createMailer } from './services/mailer.ts'

/** Cabecera interna con la dirección de quien llama. La pone `routes/auth.ts`, nunca el cliente. */
export const CLIENT_IP_HEADER = 'x-client-ip'

const MAX_NAME_LENGTH = 80
const DAY = 24 * 60 * 60

function createAuth({ db, env, mailer = createMailer(env) }: Deps) {
  const webUrl = env.PUBLIC_URL || `http://localhost:${env.WEB_PORT}`
  const { user, session, account, verification, rateLimit } = schema

  return betterAuth({
    appName: brand.name,
    baseURL: webUrl,
    basePath: '/api/auth',
    secret: env.BETTER_AUTH_SECRET,
    trustedOrigins: [new URL(webUrl).origin, ...APP_ORIGINS],
    telemetry: { enabled: false },
    database: drizzleAdapter(db, {
      provider: 'pg', transaction: true,
      schema: { user, session, account, verification, rateLimit },
    }),
    // `readSessionUser` no renueva la sesión; lo hace GET /api/auth/get-session, que también renueva la cookie.
    session: { expiresIn: 30 * DAY, updateAge: DAY },
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      resetPasswordTokenExpiresIn: 60 * 60,
      revokeSessionsOnPasswordReset: true,
      async sendResetPassword({ user: person, token }) {
        // Sin esperar: la respuesta tarda lo mismo exista o no la cuenta.
        void mailer.send({
          to: person.email,
          subject: `Cambia tu contraseña de ${brand.name}`,
          text: `Entra aquí para poner una contraseña nueva. El enlace dura una hora.\n\n${webUrl}/recuperar?token=${token}`,
        }).catch((error) => console.error('No se pudo enviar el correo:', error))
      },
    },
    user: {
      additionalFields: { role: { type: 'string', defaultValue: 'user', input: false } },
      deleteUser: {
        enabled: true,
        // Lo demás cae en cascada desde `user`; los enlaces de recuperación no.
        async afterDelete(person) {
          await db.delete(verification).where(eq(verification.value, person.id))
        },
      },
    },
    databaseHooks: {
      user: {
        create: { async before(data) { return { data: { ...data, name: data.name.slice(0, MAX_NAME_LENGTH) } } } },
        update: {
          async before(data) {
            return { data: { ...data, ...(data.name && { name: data.name.slice(0, MAX_NAME_LENGTH) }) } }
          },
        },
      },
    },
    hooks: {
      // El registro pide solo correo y contraseña: el nombre sale del correo.
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.path !== '/sign-up/email' || ctx.body?.name?.trim?.()) return
        const name = String(ctx.body?.email ?? '').split('@')[0] || brand.name
        return { context: { body: { ...ctx.body, name } } }
      }),
    },
    rateLimit: {
      enabled: true,
      storage: 'database',
      window: 60,
      max: 100,
      customRules: {
        '/sign-in/email': { window: 60, max: 10 },
        '/sign-up/email': { window: 60, max: 10 },
        '/request-password-reset': { window: 60, max: 3 },
        '/reset-password': { window: 60, max: 10 },
        '/change-password': { window: 60, max: 10 },
        '/delete-user': { window: 60, max: 10 },
      },
    },
    plugins: [bearer({ requireSignature: true })],
    advanced: {
      useSecureCookies: env.NODE_ENV === 'production',
      ipAddress: { ipAddressHeaders: [CLIENT_IP_HEADER] },
      database: { generateId: () => newId(24) },
      // Explícito: la librería lo apaga sola en las pruebas.
      disableOriginCheck: false,
      disableCSRFCheck: false,
    },
  })
}

const instances = new WeakMap<Deps, ReturnType<typeof createAuth>>()

export function getAuth(deps: Deps) {
  let auth = instances.get(deps)
  if (!auth) instances.set(deps, auth = createAuth(deps))
  return auth
}
