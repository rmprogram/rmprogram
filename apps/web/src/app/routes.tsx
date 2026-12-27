import { createBrowserRouter } from 'react-router'
import { HomePage } from '../features/home/HomePage.tsx'
import { ImagePage } from '../features/image/ImagePage.tsx'
import { AppShell } from './AppShell.tsx'
import { ErrorPage } from './ErrorPage.tsx'
import { NotFoundPage } from './NotFoundPage.tsx'
import { screens } from './screens.ts'

export const router = createBrowserRouter([{
  element: <AppShell />,
  errorElement: <ErrorPage />,
  hydrateFallbackElement: <></>,
  children: [
    { index: true, element: <HomePage /> },
    { path: 'i/:id', element: <ImagePage /> },
    { path: 'buscar', lazy: async () => ({ Component: (await screens.search()).SearchPage }) },
    { path: 'favoritos', lazy: async () => ({ Component: (await screens.favorites()).FavoritesPage }) },
    { path: 'cuenta', lazy: async () => ({ Component: (await screens.account()).AccountPage }) },
    { path: 'entrar', lazy: async () => ({ Component: (await screens.auth()).SignInPage }) },
    { path: 'registro', lazy: async () => ({ Component: (await screens.auth()).SignUpPage }) },
    { path: 'recuperar', lazy: async () => ({ Component: (await screens.recover()).RecoverPage }) },
    { path: 'privacidad', lazy: async () => ({ Component: (await screens.privacy()).PrivacyPage }) },
    { path: 'terminos', lazy: async () => ({ Component: (await screens.terms()).TermsPage }) },
    { path: 'panel', lazy: async () => ({ Component: (await screens.panel()).PanelPage }) },
    { path: '*', element: <NotFoundPage /> },
  ],
}])
