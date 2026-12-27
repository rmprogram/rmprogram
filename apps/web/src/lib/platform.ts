import { Capacitor } from '@capacitor/core'

/** Verdadero dentro de la app instalada, falso en el navegador. */
export const isApp = Capacitor.isNativePlatform()

/** Dirección de la API. Vacía en la web, donde comparte dominio. */
export const API_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '')

/** Las imágenes llegan como /files/... En la app hay que ponerles delante la API. */
export const mediaUrl = (path: string) => (path.startsWith('/') ? API_URL + path : path)

/** Convierte una ruta de la API en un enlace completo, para compartir o descargar. */
export const absoluteUrl = (path: string) => new URL(path, API_URL || window.location.origin).href
