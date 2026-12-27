import { defineConfig, devices } from '@playwright/test'
import { existsSync } from 'node:fs'

if (existsSync('.env')) process.loadEnvFile('.env')
const port = process.env.WEB_PORT ?? '5173'

export default defineConfig({
  testDir: 'e2e',
  timeout: 45_000,
  fullyParallel: true,
  use: { baseURL: `http://localhost:${port}`, locale: 'es', trace: 'off' },
  webServer: {
    command: 'pnpm dev',
    env: { TRUST_PROXY: 'true' },
    url: `http://localhost:${port}/api/me`,
    reuseExistingServer: true,
    timeout: 60_000,
  },
  projects: [
    { name: 'celular', use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } } },
    { name: 'computadora', use: { viewport: { width: 1440, height: 900 } } },
  ],
})
