// Do arquivo escolhido ao que se envia: GIF continua GIF animado (com o primeiro quadro parado, que as listas
// mostram); o resto vira WebP no tamanho de saída. Mesma regra do desktop (profile/lib/cropMedia.ts).
import { File, Paths } from 'expo-file-system'
import type { UploadFile } from '../../../../shared/api/upload'
import { fileTooLarge } from '../../../../shared/lib/fileTooLarge'
import { MAX_PROFILE_IMAGE_BYTES } from '../profileValidation'
import { cropGif } from './cropGif'
import { coversWhole, gifOutput, type Size, type SourceRect } from './cropMath'
import { cropToWebp, openGifFrames, openImage, sizeOf } from './skiaMedia'

const GIF = 'image/gif'
const WEBP = 'image/webp'
/** Lado maior do quadro parado quando o GIF entra inteiro. */
const WHOLE_STILL_MAX = 680

let sequence = 0

/** Guarda o resultado na pasta temporária: o envio lê direto do disco. */
function saved(bytes: Uint8Array, extension: 'gif' | 'webp', mimeType: string): UploadFile {
  const name = `recorte-${Date.now()}-${++sequence}.${extension}`
  const file = new File(Paths.cache, name)
  file.create({ overwrite: true })
  file.write(bytes)
  return { uri: file.uri, name, mimeType }
}

const whole = ({ width, height }: Size): SourceRect => ({ sx: 0, sy: 0, sw: width, sh: height })

function shrunk({ width, height }: Size): Size {
  const scale = Math.min(1, WHOLE_STILL_MAX / Math.max(width, height))
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) }
}

/** O recorte pega o GIF todo: vai o original, sem reescrever (qualquer releitura sairia maior). */
async function wholeGif(file: UploadFile): Promise<UploadFile> {
  const image = await openImage(file.uri)
  const size = sizeOf(image)
  return { ...file, still: saved(cropToWebp(image, whole(size), shrunk(size)), 'webp', WEBP) }
}

async function croppedGif(file: UploadFile, rect: SourceRect, target: Size): Promise<UploadFile> {
  const frames = await openGifFrames(file.uri, rect)
  const out = gifOutput(rect, target, frames.count)
  const bytes = await cropGif(frames, out)
  if (bytes.byteLength > MAX_PROFILE_IMAGE_BYTES) {
    throw new Error(`${fileTooLarge(MAX_PROFILE_IMAGE_BYTES, 'o GIF recortado', bytes.byteLength)} Tente um GIF menor ou mais curto.`)
  }
  const still = cropToWebp(await openImage(file.uri), rect, out)
  return { ...saved(bytes, 'gif', GIF), still: saved(still, 'webp', WEBP) }
}

/** Recorta o arquivo; `natural` é o tamanho da imagem original. */
export async function cropImage(file: UploadFile, rect: SourceRect, natural: Size, out: Size): Promise<UploadFile> {
  if (file.mimeType !== GIF) return saved(cropToWebp(await openImage(file.uri), rect, out), 'webp', WEBP)
  return coversWhole(rect, natural) ? wholeGif(file) : croppedGif(file, rect, out)
}
