import sharp from 'sharp'

const PREVIEW_WIDTH = 800

/** Medidas de la vista previa que muestran los chats, con la forma de la imagen. */
export function previewSize({ width, height }: { width: number; height: number }) {
  const w = Math.min(width, PREVIEW_WIDTH)
  return { width: w, height: Math.round(height * w / width) }
}

/** JPEG liviano: no todos los chats muestran WebP ni aceptan archivos grandes. */
export const previewJpeg = (data: Buffer, size: { width: number; height: number }): Promise<Buffer> =>
  sharp(data).resize({ ...size, fit: 'fill' }).jpeg({ quality: 78, mozjpeg: true }).toBuffer()
