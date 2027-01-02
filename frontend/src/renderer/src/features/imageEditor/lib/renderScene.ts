// Desenha a foto editada num canvas: o mesmo desenho serve para a prévia e para o arquivo final.
import type { Box, Size } from './cropBox'
import type { EditState } from './editState'
import { drawItem } from './itemCanvas'
import { isPlaced, type StrokeLayer } from './layers'
import { strokePath, strokeWidth } from './strokes'
import { viewScale, type Viewport } from './viewport'

export interface Scene {
  /** A foto (ou uma cópia menor dela, na prévia). */
  source: CanvasImageSource
  /** O tamanho da foto original. */
  natural: Size
  /** A imagem inteira, já girada, em pixels do original. */
  image: Size
  state: EditState
  /** O pedaço desenhado, em pixels da imagem. */
  view: Box
  /** Pixels do canvas por pixel da imagem. */
  scale: number
}

type Ctx = CanvasRenderingContext2D

function drawPhoto(ctx: Ctx, { source, natural, image, state }: Scene): void {
  ctx.save()
  ctx.translate(image.width / 2, image.height / 2)
  ctx.rotate((state.turns * Math.PI) / 2)
  if (state.flip) ctx.scale(-1, 1)
  ctx.drawImage(source, -natural.width / 2, -natural.height / 2, natural.width, natural.height)
  ctx.restore()
}

function drawStroke(ctx: Ctx, layer: StrokeLayer, image: Size): void {
  ctx.strokeStyle = layer.color
  ctx.lineWidth = strokeWidth(layer.width, image)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.stroke(new Path2D(strokePath(layer.points, image)))
}

export function renderScene(ctx: Ctx, scene: Scene): void {
  const { view, scale, image, state } = scene
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)
  ctx.imageSmoothingQuality = 'high'
  ctx.setTransform(scale, 0, 0, scale, -view.x * scale, -view.y * scale)
  drawPhoto(ctx, scene)
  for (const layer of state.layers) {
    if (isPlaced(layer)) drawItem(ctx, layer, image, scale)
    else drawStroke(ctx, layer, image)
  }
}

/** A prévia no palco, na resolução da tela. */
export function paintStage(
  canvas: HTMLCanvasElement,
  photo: { preview: CanvasImageSource; natural: Size },
  state: EditState,
  viewport: Viewport,
  density: number
): void {
  const { stage, view, image } = viewport
  canvas.width = Math.round(stage.width * density)
  canvas.height = Math.round(stage.height * density)
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  renderScene(ctx, { source: photo.preview, natural: photo.natural, image, state, view, scale: viewScale(viewport) * density })
}
