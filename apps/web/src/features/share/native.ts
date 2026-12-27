/** Solo para la app instalada. Se importa con `import()`. */
import { Media } from '@capacitor-community/media'
import { Directory, Filesystem } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'
import { brand, type ImageDetail } from '@vizora/shared'
import { absoluteUrl } from '../../lib/platform.ts'
import { NoPhotoAccess } from './errors.ts'
import type { ShareOutcome } from './share.ts'

export async function shareLink(title: string, url: string): Promise<ShareOutcome> {
  try {
    await Share.share({ title, url, dialogTitle: 'Compartir' })
    return 'shared'
  } catch (error) {
    // El menú cerrado sin elegir llega como error.
    if (/cancel/i.test((error as Error).message)) return 'cancelled'
    throw error
  }
}

export async function shareFile(uri: string): Promise<void> {
  await Share.share({ files: [uri], dialogTitle: 'Compartir' }).catch((error: Error) => {
    if (!/cancel/i.test(error.message)) throw error
  })
}

export async function saveToGallery(image: ImageDetail): Promise<void> {
  const file = await download(image)
  const { uri } = await Filesystem.writeFile({ path: file.name, data: file.data, directory: Directory.Cache })
  try {
    // Android guarda dentro de un álbum propio de la app.
    const { path } = await Media.getAlbumsPath()
    await Media.createAlbum({ name: brand.name }).catch(() => {}) // Ya existe desde la primera vez.
    await Media.savePhoto({
      path: uri,
      albumIdentifier: `${path}/${brand.name}`,
      // Sin extensión. El final del identificador evita que dos imágenes con el mismo título se pisen.
      fileName: `${file.name.replace(/\.[^.]+$/, '')}-${image.id.slice(-6)}`,
    })
  } catch (error) {
    if ((error as { code?: string }).code === 'accessDenied') throw new NoPhotoAccess(uri)
    throw new Error('No pudimos guardar la imagen. Inténtalo otra vez.')
  }
  await Filesystem.deleteFile({ path: file.name, directory: Directory.Cache }).catch(() => {})
}

/** Trae el original con el nombre y el tipo que indica el servidor. */
async function download(image: ImageDetail): Promise<{ name: string; data: string }> {
  const response = await fetch(absoluteUrl(image.downloadUrl)).catch(() => {
    throw new Error('No hay conexión. Revisa tu internet e inténtalo otra vez.')
  })
  if (!response.ok) {
    throw new Error(response.status === 404 ? 'Esta imagen ya no está disponible.' : 'No pudimos bajar la imagen. Inténtalo otra vez.')
  }
  const blob = await response.blob()
  const name = /filename="([^"/\\]+)"/.exec(response.headers.get('content-disposition') ?? '')?.[1]
    ?? `imagen.${blob.type.split('/')[1]?.replace('jpeg', 'jpg') || 'png'}`
  return { name, data: await base64(blob) }
}

const base64 = (blob: Blob) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader()
  reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '')
  reader.onerror = () => reject(new Error('No pudimos leer la imagen.'))
  reader.readAsDataURL(blob)
})
