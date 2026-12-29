export { realBrand } from './brands.ts'
import { createFakeAi } from './fake.ts'
import { createOpenAiProvider } from './openai.ts'
import type { AiProvider } from './types.ts'

export * from './types.ts'
export * from './text.ts'
export { createFakeAi, type FakeOptions } from './fake.ts'
export { createOpenAiProvider } from './openai.ts'

/** Elige el proveedor. Sin clave, o con AI_PROVIDER=fake, no se gasta nada. */
export function createAi(env: Record<string, string | undefined> = process.env): AiProvider {
  if (env.AI_PROVIDER !== 'openai' || !env.OPENAI_API_KEY) return createFakeAi()
  return createOpenAiProvider(env)
}
