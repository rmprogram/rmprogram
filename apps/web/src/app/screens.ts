/** Pantallas que no hacen falta para ver el inicio ni una imagen. Cada una viaja en su propio archivo. */
export const screens = {
  search: () => import('../features/search/SearchPage.tsx'),
  favorites: () => import('../features/favorites/FavoritesPage.tsx'),
  account: () => import('../features/account/AccountPage.tsx'),
  auth: () => import('../features/account/AuthPage.tsx'),
  recover: () => import('../features/account/RecoverPage.tsx'),
  privacy: () => import('../features/legal/PrivacyPage.tsx'),
  terms: () => import('../features/legal/TermsPage.tsx'),
  panel: () => import('../features/admin/PanelPage.tsx'),
}

/** Con el inicio ya a la vista, adelanta las de uso frecuente para que abran al instante y sin conexión. */
export function preloadScreens(): void {
  const load = () => {
    for (const screen of [screens.search, screens.favorites, screens.account, screens.auth]) void screen().catch(() => {})
    void import('../features/account/AuthSheet.tsx').catch(() => {})
  }
  setTimeout(() => ('requestIdleCallback' in window ? requestIdleCallback(load) : load()), 2500)
}
