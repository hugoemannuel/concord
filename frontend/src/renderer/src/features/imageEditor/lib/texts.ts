// O texto por cima da foto: quebra de linha, tamanho e cores. Medir e desenhar é de cada plataforma.
import type { Box, Size } from './cropBox'
import { newLayerId, type TextLayer } from './layers'

export const MAX_TEXT = 200
/** Letras por linha antes de quebrar: frase comprida vira parágrafo em vez de uma tira minúscula. */
const LINE_LETTERS = 24
/** Em relação à altura da letra. */
export const LINE_HEIGHT = 1.25
const PADDING = { x: 0.45, y: 0.2 }

function wrapLine(line: string): string[] {
  const lines: string[] = ['']
  for (const word of line.split(' ')) {
    const last = lines[lines.length - 1]
    if (last && last.length + 1 + word.length > LINE_LETTERS) lines.push(word)
    else lines[lines.length - 1] = last ? `${last} ${word}` : word
  }
  return lines
}

export const textLines = (text: string): string[] => text.split('\n').flatMap(wrapLine)

export const longSide = ({ width, height }: Size): number => Math.max(width, height)

/** Altura da letra em pixels da imagem. */
export const fontPx = (layer: TextLayer, image: Size): number => Math.max(1, layer.size * longSide(image))

/** A caixa do texto, em pixels da imagem, a partir do tamanho do que está escrito. */
export function textBox(written: Size, font: number): Size {
  return { width: written.width + 2 * PADDING.x * font, height: written.height + 2 * PADDING.y * font }
}

/** Preto ou branco: o que se lê em cima da cor. */
export function readableOn(color: string): string {
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16))
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? '#000000' : '#ffffff'
}

/** O tamanho de uma peça nova, em relação ao pedaço à vista. */
export const sizeInView = (share: number, view: Box, image: Size): number =>
  (share * Math.max(view.w, view.h)) / longSide(image)

/** Um texto novo, no meio do que está à vista. */
export function newText(crop: Box, view: Box, image: Size, style: Pick<TextLayer, 'color' | 'filled'>): TextLayer {
  return {
    kind: 'text',
    id: newLayerId(),
    text: '',
    x: crop.x + crop.w / 2,
    y: crop.y + crop.h / 2,
    size: sizeInView(0.08, view, image),
    angle: 0,
    ...style
  }
}

/** O texto como entra na foto ao fechar o campo (cabendo na largura à vista), ou null se ficou vazio. */
export function writtenText(draft: TextLayer, measure: (layer: TextLayer) => Size, view: Box): TextLayer | null {
  const text = draft.text.trim()
  if (!text) return null
  const written = { ...draft, text }
  return fitText(written, measure(written), view)
}

/** O texto que não cabe na largura à vista encolhe até caber. */
export function fitText(layer: TextLayer, box: Size, view: Box): TextLayer {
  const room = view.w * 0.92
  return box.width <= room ? layer : { ...layer, size: (layer.size * room) / box.width }
}
