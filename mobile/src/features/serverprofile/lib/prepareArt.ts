// Adaptado do desktop (serverprofile/lib/bannerImageFile.ts): a parada vai reduzida; a animada (GIF ou WEBP), só no
// banner, vai inteira, com o quadro parado que aparece onde nada se mexe.
import type { UploadFile } from '../../../shared/api/upload'
import { fileTooLarge } from '../../../shared/lib/fileTooLarge'
import { MAX_PROFILE_IMAGE_BYTES } from '../../profile/lib/profileValidation'
import { isAnimatedImage, redrawImage } from './artImage'

/** Onde a imagem entra: só o banner anima. */
export type ArtUse = 'banner' | 'still'

export interface PickedImage extends UploadFile {
  size: number
  width: number
  height: number
}

export type PreparedArt = { file: UploadFile; still?: UploadFile } | { problem: string }

/** O banner tem 96 px de altura no cartão: isto sobra até em tela densa. */
const FRAME_MAX = { width: 1280, height: 720 }
const STILL_MAX = { width: 2560, height: 1440 }
const STILL_TYPES = ['image/png', 'image/jpeg', 'image/webp']
const WRONG_TYPE: Record<ArtUse, string> = {
  banner: 'Escolha uma imagem PNG, JPEG, WEBP ou GIF.',
  still: 'Escolha uma imagem PNG, JPEG ou WEBP.'
}

const fits = ({ width, height, size }: PickedImage): boolean => width <= STILL_MAX.width && height <= STILL_MAX.height && size <= MAX_PROFILE_IMAGE_BYTES

/** A imagem parada: a do aparelho, se já serve; senão, redesenhada menor (num formato que o app não abre, o aviso). */
async function prepareStill(image: PickedImage, use: ArtUse, animated: boolean): Promise<PreparedArt> {
  if (!animated && STILL_TYPES.includes(image.mimeType) && fits(image)) return { file: image }
  try {
    return { file: await redrawImage(image.uri, STILL_MAX) }
  } catch {
    return { problem: WRONG_TYPE[use] }
  }
}

/** Confere a imagem escolhida e deixa pronta para enviar (ou diz o problema). */
export async function prepareArt(image: PickedImage, use: ArtUse): Promise<PreparedArt> {
  const animated = isAnimatedImage(image)
  if (use === 'still' || !animated) return prepareStill(image, use, animated)
  if (image.size > MAX_PROFILE_IMAGE_BYTES) return { problem: fileTooLarge(MAX_PROFILE_IMAGE_BYTES, 'essa imagem animada', image.size) }
  return { file: image, still: await redrawImage(image.uri, FRAME_MAX) }
}
