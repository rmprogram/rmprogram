/** Botón Atrás y enlaces entrantes de la app. Se importa solo dentro de ella. */
import { App } from '@capacitor/app'
import { imagePath } from './links.ts'

type Router = { navigate: (to: string, options?: { replace?: boolean }) => unknown }

/** Atrás cierra primero lo que esté encima de la pantalla. */
function closeOverlay(): boolean {
  const dialog = [...document.querySelectorAll('dialog[open]')].at(-1)
  if (dialog) {
    dialog.dispatchEvent(new Event('cancel', { cancelable: true }))
    return true
  }
  const menu = document.querySelector('[role="menu"]')
  menu?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  return Boolean(menu)
}

export function startApp(router: Router): void {
  void App.addListener('backButton', () => {
    if (closeOverlay()) return
    // El enrutador numera las entradas: 0 es la primera de esta visita.
    if ((window.history.state as { idx?: number } | null)?.idx) window.history.back()
    else if (window.location.pathname !== '/') void router.navigate('/', { replace: true })
    else void App.exitApp()
  })

  const open = (link: string) => {
    const path = imagePath(link)
    if (path && path !== window.location.pathname) void router.navigate(path)
  }
  void App.addListener('appUrlOpen', ({ url }) => open(url))
  void App.getLaunchUrl().then((launch) => launch && open(launch.url))
}
