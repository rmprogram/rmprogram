import type { SessionUser } from '@vizora/shared'
import { getAuth } from '../auth.ts'
import type { Deps } from '../context.ts'

/** Lee la cuenta de la petición, por cookie o por portador. */
export async function readSessionUser(deps: Deps, headers: Headers): Promise<SessionUser | null> {
  if (!headers.has('cookie') && !headers.has('authorization')) return null
  const found = await getAuth(deps).api.getSession({ headers, query: { disableRefresh: true } })
  if (!found) return null
  const { id, name, email, role } = found.user
  return { id, name, email, role: role === 'owner' ? 'owner' : 'user' }
}
