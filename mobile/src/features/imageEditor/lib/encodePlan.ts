// Como a foto editada é gravada: no formato do original (JPEG continua JPEG, PNG mantém a
// transparência), sem sair muito maior do que entrou.
import { pixelBox, type Box, type Size } from './cropBox'
import { orientedSize, type EditState } from './editState'
import type { StillType } from './imageKind'

/** Lado maior do resultado: foto de 48 MP ou mais sai com 4096, que sobra para qualquer tela. */
export const MAX_OUTPUT_SIDE = 4096

export interface Encoding {
  type: StillType
  /** De 0 a 1; o PNG ignora. */
  quality: number
}

/** Tentativas, da melhor para a mais leve: vale a primeira que couber no orçamento. */
const LADDER: Record<StillType, Encoding[]> = {
  'image/jpeg': [
    { type: 'image/jpeg', quality: 0.92 },
    { type: 'image/jpeg', quality: 0.85 }
  ],
  'image/webp': [
    { type: 'image/webp', quality: 0.92 },
    { type: 'image/webp', quality: 0.85 }
  ],
  // O PNG que incha (foto salva como PNG) vira WebP, que também guarda a transparência.
  'image/png': [
    { type: 'image/png', quality: 1 },
    { type: 'image/webp', quality: 0.92 }
  ]
}

const SMALL = 512 * 1024
/** Acima disto a imagem iria como arquivo para baixar (docs/adr/0162-anexos-de-ate-100-mb.md). */
const LARGE = 25 * 1024 * 1024

/** Quantos bytes o resultado pode ter sem contar como "inchou". */
export const byteBudget = (originalBytes: number): number =>
  Math.min(LARGE, Math.max(SMALL, originalBytes * 1.25))

/** Grava com a primeira opção que couber; se nenhuma couber, fica a menor. */
export async function encodeWithin<T>(
  type: StillType,
  budget: number,
  encode: (e: Encoding) => T | Promise<T>,
  sizeOf: (result: T) => number
): Promise<T> {
  let best: T | null = null
  for (const attempt of LADDER[type]) {
    const result = await encode(attempt)
    if (sizeOf(result) <= budget) return result
    if (best === null || sizeOf(result) < sizeOf(best)) best = result
  }
  return best as T
}

export interface OutputPlan {
  /** A imagem inteira, já girada, em pixels do original. */
  image: Size
  /** O pedaço que fica, em pixels do original. */
  crop: Box
  /** O tamanho do resultado. */
  out: Size
  scale: number
}

export function planOutput(natural: Size, state: EditState, maxSide = MAX_OUTPUT_SIDE): OutputPlan {
  const image = orientedSize(natural, state.turns)
  const crop = pixelBox(state.crop, image)
  const scale = Math.min(1, maxSide / Math.max(crop.w, crop.h))
  const out = {
    width: Math.max(1, Math.round(crop.w * scale)),
    height: Math.max(1, Math.round(crop.h * scale))
  }
  return { image, crop, out, scale }
}

const EXTENSION: Record<StillType, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp'
}
const VALID_EXTENSION: Record<StillType, RegExp> = {
  'image/jpeg': /\.jpe?g$/i,
  'image/png': /\.png$/i,
  'image/webp': /\.webp$/i
}

/** O nome do original, com a extensão do que foi gravado. */
export function editedName(name: string, type: StillType): string {
  if (VALID_EXTENSION[type].test(name)) return name
  return `${name.replace(/\.[^./\\]*$/, '') || 'imagem'}.${EXTENSION[type]}`
}

/**
 * Acima disto (fotos de 48 e 50 MP passam) o celular não abre a foto para editar: ao gravar ela fica inteira na
 * memória, com 4 bytes por pixel, e em dobro quando o EXIF manda girar (uns 400 MB no limite).
 */
export const MAX_EDIT_PIXELS = 52_000_000

export const tooBigToEdit = ({ width, height }: Size): boolean => width * height > MAX_EDIT_PIXELS
