/** La persona negó el permiso de fotos. Guarda el archivo para poder compartirlo. */
export class NoPhotoAccess extends Error {
  readonly fileUri: string
  constructor(fileUri: string) {
    super('No diste permiso para guardar en tus fotos, pero puedes compartir el archivo.')
    this.name = 'NoPhotoAccess'
    this.fileUri = fileUri
  }
}
