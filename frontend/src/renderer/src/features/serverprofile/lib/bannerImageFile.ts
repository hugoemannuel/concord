// A imagem do banner: a parada segue o caminho de sempre (reduzida); a animada
// (GIF ou WEBP) vai inteira, com o quadro parado que aparece onde nada se mexe.

import { fileTooLarge } from '../../../shared/lib/fileTooLarge'
import { fitWithin } from '../../call/lib/backgroundImage'
import { imageFileProblem, shrinkImage, THEME_IMAGE_ACCEPT } from '../../appearance/lib/themeImageFile'
import { MAX_PROFILE_IMAGE_BYTES } from '../../profile/lib/profileValidation'

/** Onde a imagem entra: só o banner anima. */
export type ArtUse = 'banner' | 'still'

export const ART_ACCEPT: Record<ArtUse, string> = {
  banner: `${THEME_IMAGE_ACCEPT},image/gif`,
  still: THEME_IMAGE_ACCEPT
}

/** O banner tem 96 px de altura no cartão: isto sobra até em tela densa. */
const STILL_MAX_W = 1280
const STILL_MAX_H = 720

const HEADER_BYTES = 21
const WEBP_FLAGS_AT = 20
const WEBP_ANIMATION_FLAG = 0x02

/** O WEBP diz que anima no cabeçalho (VP8X); GIF conta sempre, como no servidor. */
export async function isAnimatedImage(file: Blob): Promise<boolean> {
  if (file.type === 'image/gif') return true
  if (file.type !== 'image/webp') return false
  const head = new Uint8Array(await file.slice(0, HEADER_BYTES).arrayBuffer())
  const chunk = String.fromCharCode(...head.slice(12, 16))
  return chunk === 'VP8X' && (head[WEBP_FLAGS_AT] & WEBP_ANIMATION_FLAG) !== 0
}

/** O primeiro quadro, reduzido. */
export async function stillFrame(file: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(file)
  try {
    const { width, height } = fitWithin(bitmap.width, bitmap.height, STILL_MAX_W, STILL_MAX_H)
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0, width, height)
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Não foi possível ler a imagem.'))), 'image/webp', 0.86)
    )
  } finally {
    bitmap.close()
  }
}

export type PreparedImage = { file: Blob; still?: Blob } | { problem: string }

const problemOf = (file: File, use: ArtUse, animated: boolean): string | null => {
  if (use === 'still' || !animated) {
    const problem = imageFileProblem(file)
    return problem && use === 'banner' ? problem.replace('PNG, JPEG ou WEBP', 'PNG, JPEG, WEBP ou GIF') : problem
  }
  if (file.size <= MAX_PROFILE_IMAGE_BYTES) return null
  return fileTooLarge(MAX_PROFILE_IMAGE_BYTES, 'essa imagem animada', file.size)
}

/** Confere o arquivo escolhido e deixa pronto para enviar (ou diz o problema). */
export async function prepareArtImage(file: File, use: ArtUse): Promise<PreparedImage> {
  const animated = use === 'banner' && (await isAnimatedImage(file))
  const problem = problemOf(file, use, animated)
  if (problem) return { problem }
  return animated ? { file, still: await stillFrame(file) } : { file: await shrinkImage(file) }
}
