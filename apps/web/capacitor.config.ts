import type { CapacitorConfig } from '@capacitor/cli'
import { brand } from '../../packages/shared/src/brand.ts'

const config: CapacitorConfig = {
  appId: brand.appId,
  appName: brand.name,
  webDir: 'dist',
}

export default config
