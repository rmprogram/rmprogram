import { expect, test, vi } from 'vitest'
import { RequestError } from './http.ts'
import { onSessionLost, queryClient } from './query.ts'

test('avisa cuando una consulta dice que ya no hay sesión; otras fallas no', async () => {
  const lost = vi.fn()
  onSessionLost(lost)
  const fail = (status: number, code: string) => queryClient.fetchQuery({
    queryKey: ['prueba', status, code], retry: false, queryFn: () => { throw new RequestError(status, code, 'x') },
  }).catch(() => {})
  await fail(404, 'no-existe')
  // Una contraseña mal escrita también es un 401, pero la sesión sigue.
  await fail(401, 'clave-incorrecta')
  expect(lost).not.toHaveBeenCalled()
  await fail(401, 'sin-cuenta')
  expect(lost).toHaveBeenCalledTimes(1)
})
