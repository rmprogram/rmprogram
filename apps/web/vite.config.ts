import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import { brand } from '../../packages/shared/src/brand.ts'

const root = fileURLToPath(new URL('../../', import.meta.url))

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, root, '')
  const api = `http://localhost:${env.PORT || 8787}`
  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'marca',
        // El HTML usa %MARCA_...% para no escribir el nombre a mano.
        transformIndexHtml: (html) => html
          .replaceAll('%MARCA_NOMBRE%', brand.name)
          .replaceAll('%MARCA_LEMA%', brand.tagline)
          .replaceAll('%MARCA_DESCRIPCION%', brand.description)
          .replaceAll('%MARCA_LOGO%', brand.logo),
      },
    ],
    envDir: root,
    build: {
      rolldownOptions: {
        // La web usa la marca y los tipos. Sin esto, los esquemas de zod viajarían en el paquete inicial.
        treeshake: { moduleSideEffects: [{ test: /packages\/shared\/src/, sideEffects: false }] },
      },
    },
    server: {
      port: Number(env.WEB_PORT || 5173),
      strictPort: true,
      proxy: { '/api': api, '/files': api },
    },
  }
})
