import { createDb, databaseUrl, loadRootEnv, schema } from '@vizora/db'
import { eq } from 'drizzle-orm'

const email = process.argv[2]?.trim().toLowerCase()
if (!email) {
  console.error('Uso: pnpm owner:grant correo@ejemplo.com')
  process.exit(1)
}

loadRootEnv()
const db = createDb(databaseUrl(), { max: 1 })
const { user } = schema
const updated = await db.update(user).set({ role: 'owner', updatedAt: new Date() })
  .where(eq(user.email, email)).returning({ id: user.id })
await db.$client.end()

if (!updated.length) {
  console.error(`No hay ninguna cuenta con el correo ${email}. Regístrala primero.`)
  process.exit(1)
}
console.log(`Listo: ${email} ahora tiene el rol de dueño.`)
