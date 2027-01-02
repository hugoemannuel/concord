// Mede e desenha no canvas as peças que ficam por cima da foto.
import type { Size } from './cropBox'
import type { PlacedLayer, TextLayer } from './layers'
import { pictureBox } from './pictureLayer'
import { fontPx, LINE_HEIGHT, readableOn, textBox, textLines } from './texts'

type Ctx = CanvasRenderingContext2D

const fontOf = (px: number): string => `600 ${px}px 'Outfit Variable', 'Noto Sans', system-ui, sans-serif`

let ruler: Ctx | null = null
function rulerCtx(): Ctx {
  ruler ??= document.createElement('canvas').getContext('2d')
  if (!ruler) throw new Error('canvas indisponível')
  return ruler
}

/** Mede sempre no mesmo corpo de letra e escala: a caixa não treme ao aumentar. */
const RULER_PX = 100

function textSize(layer: TextLayer, image: Size): Size {
  const ctx = rulerCtx()
  ctx.font = fontOf(RULER_PX)
  const px = fontPx(layer, image)
  const lines = textLines(layer.text)
  const width = (Math.max(...lines.map((l) => ctx.measureText(l).width)) * px) / RULER_PX
  return textBox({ width, height: lines.length * LINE_HEIGHT * px }, px)
}

/** O tamanho da peça sem girar, em pixels da imagem. */
export const itemSize = (layer: PlacedLayer, image: Size): Size =>
  layer.kind === 'text' ? textSize(layer, image) : pictureBox(layer, image)

function drawText(ctx: Ctx, layer: TextLayer, image: Size, box: Size, scale: number): void {
  const px = fontPx(layer, image)
  const lines = textLines(layer.text)
  if (layer.filled) {
    ctx.fillStyle = layer.color
    ctx.beginPath()
    ctx.roundRect(-box.width / 2, -box.height / 2, box.width, box.height, px * 0.3)
    ctx.fill()
  } else {
    // Sombra para a letra aparecer em qualquer foto.
    ctx.shadowColor = 'rgba(0, 0, 0, 0.6)'
    ctx.shadowBlur = px * 0.15 * scale
  }
  ctx.fillStyle = layer.filled ? readableOn(layer.color) : layer.color
  ctx.font = fontOf(px)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  lines.forEach((line, i) => ctx.fillText(line, 0, (i - (lines.length - 1) / 2) * LINE_HEIGHT * px))
}

/** `scale`: pixels do canvas por pixel da imagem (a sombra do canvas não acompanha a escala sozinha). */
export function drawItem(ctx: Ctx, layer: PlacedLayer, image: Size, scale: number): void {
  ctx.save()
  ctx.translate(layer.x * image.width, layer.y * image.height)
  ctx.rotate(layer.angle)
  const box = itemSize(layer, image)
  if (layer.kind === 'text') drawText(ctx, layer, image, box, scale)
  else ctx.drawImage(layer.picture, -box.width / 2, -box.height / 2, box.width, box.height)
  ctx.restore()
}
