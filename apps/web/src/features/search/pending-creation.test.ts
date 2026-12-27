import { beforeEach, expect, test } from 'vitest'
import { pendingCreation } from './pending-creation.ts'

beforeEach(() => pendingCreation.clear())

test('un pedido en marcha se recupera al volver a la misma búsqueda', () => {
  pendingCreation.keep('Faros antiguos', 'p1')
  expect(pendingCreation.of('faros antiguos ')).toBe('p1')
  expect(pendingCreation.of('gatos')).toBeUndefined()
})

test('uno viejo o terminado ya no aparece', () => {
  pendingCreation.keep('faros', 'p1', Date.now() - 25 * 3_600_000)
  expect(pendingCreation.of('faros')).toBeUndefined()
  pendingCreation.keep('faros', 'p2')
  pendingCreation.clear()
  expect(pendingCreation.of('faros')).toBeUndefined()
})
