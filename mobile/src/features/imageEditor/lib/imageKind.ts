// Que imagem é esta, pelo começo do arquivo (o tipo que o sistema informa às vezes falta ou mente).
// GIF, PNG e WebP animados não são editáveis: a edição guardaria só um quadro.

export type StillType = 'image/jpeg' | 'image/png' | 'image/webp'

/** Quanto ler do arquivo: o aviso de animação vem antes dos pixels. */
export const HEAD_BYTES = 256 * 1024

const text = (bytes: Uint8Array, at: number, length: number): string =>
  String.fromCharCode(...bytes.subarray(at, at + length))

const PNG_SIGNATURE = '\x89PNG\r\n\x1a\n'

/** O bloco acTL (antes do IDAT) é o que faz de um PNG um APNG. */
function isAnimatedPng(bytes: Uint8Array): boolean {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let at = PNG_SIGNATURE.length
  while (at + 8 <= bytes.length) {
    const type = text(bytes, at + 4, 4)
    if (type === 'acTL') return true
    if (type === 'IDAT') return false
    at += 12 + view.getUint32(at)
  }
  return false
}

const WEBP_ANIMATION_FLAG = 0x02

const isAnimatedWebp = (bytes: Uint8Array): boolean =>
  text(bytes, 12, 4) === 'VP8X' && (bytes[20] & WEBP_ANIMATION_FLAG) !== 0

/** O tipo da imagem parada, ou null se não dá para editar (animada, GIF ou outro formato). */
export function stillImageType(bytes: Uint8Array): StillType | null {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg'
  if (text(bytes, 0, 8) === PNG_SIGNATURE) return isAnimatedPng(bytes) ? null : 'image/png'
  const webp = text(bytes, 0, 4) === 'RIFF' && text(bytes, 8, 4) === 'WEBP'
  return webp && !isAnimatedWebp(bytes) ? 'image/webp' : null
}
