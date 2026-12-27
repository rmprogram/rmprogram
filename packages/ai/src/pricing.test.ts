import { expect, test } from 'vitest'
import { reserveTokens } from './pricing.ts'

// Tokens que informó OpenAI el 27 de diciembre de 2026 con gpt-image-2.6 (pnpm bot compare).
test.each([
  ['low', '1024x1536', 664],
  ['medium', '1024x1536', 1132],
  ['high', '1024x1536', 1372],
  ['medium', '1536x2304', 1756],
])('lo que se aparta en %s %s cubre lo medido', (quality, size, measured) => {
  expect(reserveTokens(quality, size)).toBeGreaterThan(measured)
})
