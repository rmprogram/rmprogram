import { QueryClientProvider } from '@tanstack/react-query'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router/dom'
import { IconContext } from '@phosphor-icons/react'
import { router } from './app/routes.tsx'
import { isApp } from './lib/platform.ts'
import { queryClient } from './lib/query.ts'
import { applyBrand } from './lib/theme.ts'
import './styles.css'

applyBrand()
if (isApp) void import('./features/share/native-app.ts').then(({ startApp }) => startApp(router))

createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={queryClient}>
    <IconContext value={{ weight: 'bold' }}>
      <RouterProvider router={router} />
    </IconContext>
  </QueryClientProvider>,
)
