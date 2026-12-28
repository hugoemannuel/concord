import { ImageFormat, Skia, type SkImage } from '@shopify/react-native-skia'
import { File, Paths } from 'expo-file-system'
import type { UploadFile } from '../../../shared/api/upload'

// O que o desktop faz com createImageBitmap e canvas (serverprofile/lib/bannerImageFile.ts), com o que o aparelho tem.

const HEADER_BYTES = 21
const WEBP_FLAGS_AT = 20
const WEBP_ANIMATION_FLAG = 0x02
const JPEG_QUALITY = 86

/** O maior tamanho que cabe em `max`, sem esticar. */
export function fitWithin(width: number, height: number, max: { width: number; height: number }): { width: number; height: number } {
  const scale = Math.min(1, max.width / width, max.height / height)
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) }
}

function readHead(uri: string): Uint8Array {
  const handle = new File(uri).open()
  try {
    return handle.readBytesSync(HEADER_BYTES)
  } finally {
    handle.close()
  }
}

/** O WEBP diz que anima no cabeçalho (VP8X); GIF conta sempre, como no servidor. */
export function isAnimatedImage({ uri, mimeType }: Pick<UploadFile, 'uri' | 'mimeType'>): boolean {
  if (mimeType === 'image/gif') return true
  if (mimeType !== 'image/webp') return false
  const head = readHead(uri)
  return String.fromCharCode(...head.slice(12, 16)) === 'VP8X' && (head[WEBP_FLAGS_AT] & WEBP_ANIMATION_FLAG) !== 0
}

async function firstFrame(uri: string): Promise<SkImage> {
  const data = await Skia.Data.fromURI(uri)
  const image = Skia.Image.MakeImageFromEncoded(data) ?? Skia.AnimatedImage.MakeAnimatedImageFromEncoded(data)?.getCurrentFrame()
  if (!image) throw new Error('Não foi possível ler a imagem.')
  return image
}

/** Um JPEG novo com a imagem (o primeiro quadro, se ela anima) reduzida para caber em `max`. */
export async function redrawImage(uri: string, max: { width: number; height: number }): Promise<UploadFile & { size: number }> {
  const image = await firstFrame(uri)
  const { width, height } = fitWithin(image.width(), image.height(), max)
  const surface = Skia.Surface.Make(width, height)
  if (!surface) throw new Error('Não foi possível ler a imagem.')
  surface.getCanvas().drawImageRect(image, Skia.XYWHRect(0, 0, image.width(), image.height()), Skia.XYWHRect(0, 0, width, height), Skia.Paint())
  const bytes = surface.makeImageSnapshot().encodeToBytes(ImageFormat.JPEG, JPEG_QUALITY)
  const name = `fundo-${Date.now()}.jpg`
  const file = new File(Paths.cache, name)
  file.create({ overwrite: true })
  await file.write(bytes)
  return { uri: file.uri, name, mimeType: 'image/jpeg', size: bytes.length }
}
