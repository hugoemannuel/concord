// A imagem de fundo escolhida no editor: confere o arquivo e reduz para o tamanho de uma tela grande antes de
// enviar, como no desktop (appearance/lib/themeImageFile.ts).
import { File, Paths } from 'expo-file-system'
import type { UploadFile } from '../../../shared/api/upload'
import type { Size } from '../../profile/lib/crop/cropMath'
import { cropToWebp, openImage, sizeOf } from '../../profile/lib/crop/skiaMedia'

const ACCEPT = ['image/png', 'image/jpeg', 'image/webp']
/** Teto do arquivo escolhido, antes de reduzir. */
const MAX_FILE = 20 * 1024 * 1024
/** Maior lado da imagem guardada (uma tela 1440p, deitada ou em pé). */
const MAX_LONG = 2560
const MAX_SHORT = 1440

/** O motivo de recusar o arquivo; null = serve. */
export function imageFileProblem(file: { mimeType: string; size: number }): string | null {
  if (!ACCEPT.includes(file.mimeType)) return 'Escolha uma imagem PNG, JPEG ou WEBP.'
  return file.size > MAX_FILE ? 'A imagem é grande demais (máx. 20 MB).' : null
}

/** O tamanho reduzido para caber, sem ampliar. */
export function fitted({ width, height }: Size): Size {
  const scale = Math.min(1, MAX_LONG / Math.max(width, height), MAX_SHORT / Math.min(width, height))
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) }
}

/** Reduz a imagem e guarda na pasta temporária, de onde o envio lê. */
export async function shrinkImage(uri: string): Promise<UploadFile> {
  const image = await openImage(uri)
  const { width, height } = sizeOf(image)
  const name = `fundo-${Date.now()}.webp`
  const file = new File(Paths.cache, name)
  file.create({ overwrite: true })
  file.write(cropToWebp(image, { sx: 0, sy: 0, sw: width, sh: height }, fitted({ width, height })))
  return { uri: file.uri, name, mimeType: 'image/webp' }
}
