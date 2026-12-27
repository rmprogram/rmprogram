import type { SessionUser } from '@vizora/shared'
import type { Deps } from '../context.ts'

/** Lee la cuenta de la petición. La completa el área de cuentas. */
export async function readSessionUser(_deps: Deps, _headers: Headers): Promise<SessionUser | null> {
  return null
}
