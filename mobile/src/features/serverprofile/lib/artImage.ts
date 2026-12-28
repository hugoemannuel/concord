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

interface Size {
  width: number
  height: number
}

/** O pedaço da imagem que entra no desenho. */
interface Piece extends Size {
  x: number
  y: number
}

/** Desenha o pedaço num tamanho novo e devolve os bytes no formato pedido. */
function drawPiece(image: SkImage, from: Piece, { width, height }: Size, format: ImageFormat): Uint8Array {
  const surface = Skia.Surface.Make(width, height)
  if (!surface) throw new Error('Não foi possível ler a imagem.')
  surface.getCanvas().drawImageRect(image, Skia.XYWHRect(from.x, from.y, from.width, from.height), Skia.XYWHRect(0, 0, width, height), Skia.Paint())
  return surface.makeImageSnapshot().encodeToBytes(format, JPEG_QUALITY)
}

async function saveInCache(name: string, mimeType: string, bytes: Uint8Array): Promise<UploadFile & { size: number }> {
  const file = new File(Paths.cache, name)
  file.create({ overwrite: true })
  await file.write(bytes)
  return { uri: file.uri, name, mimeType, size: bytes.length }
}

/** Um JPEG novo com a imagem (o primeiro quadro, se ela anima) reduzida para caber em `max`. */
export async function redrawImage(uri: string, max: Size): Promise<UploadFile & { size: number }> {
  const image = await firstFrame(uri)
  const whole = { x: 0, y: 0, width: image.width(), height: image.height() }
  const bytes = drawPiece(image, whole, fitWithin(whole.width, whole.height, max), ImageFormat.JPEG)
  return saveInCache(`fundo-${Date.now()}.jpg`, 'image/jpeg', bytes)
}

/** O maior quadrado do meio da imagem. */
export function middleSquare(width: number, height: number): Piece {
  const side = Math.min(width, height)
  return { x: (width - side) / 2, y: (height - side) / 2, width: side, height: side }
}

/** Um PNG quadrado (guarda a transparência) com o meio da imagem, no tamanho `side`. */
export async function squareImage(uri: string, side: number): Promise<UploadFile & { size: number }> {
  const image = await firstFrame(uri)
  const bytes = drawPiece(image, middleSquare(image.width(), image.height()), { width: side, height: side }, ImageFormat.PNG)
  return saveInCache(`icone-${Date.now()}.png`, 'image/png', bytes)
}
