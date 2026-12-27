import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['packages/**/*.test.{ts,tsx}', 'apps/**/*.test.{ts,tsx}'],
    globalSetup: ['./packages/db/src/testing-setup.ts'],
    testTimeout: 20_000,
    hookTimeout: 30_000,
  },
})
