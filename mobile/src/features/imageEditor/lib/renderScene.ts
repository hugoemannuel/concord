// Desenha a foto editada num canvas do Skia. As camadas usam o mesmo desenho na prévia e no arquivo final.
import { FilterMode, MipmapMode, PaintStyle, Skia, StrokeCap, StrokeJoin, type SkCanvas, type SkImage } from '@shopify/react-native-skia'
import type { Size } from './cropBox'
import type { EditState } from './editState'
import type { OutputPlan } from './encodePlan'
import { drawItem } from './itemSkia'
import { isPlaced, type Layer, type StrokeLayer } from './layers'
import { strokePath, strokeWidth } from './strokes'

function drawStroke(canvas: SkCanvas, layer: StrokeLayer, image: Size): void {
  const path = Skia.Path.MakeFromSVGString(strokePath(layer.points, image))
  if (!path) return
  const paint = Skia.Paint()
  paint.setAntiAlias(true)
  paint.setStyle(PaintStyle.Stroke)
  paint.setColor(Skia.Color(layer.color))
  paint.setStrokeWidth(strokeWidth(layer.width, image))
  paint.setStrokeCap(StrokeCap.Round)
  paint.setStrokeJoin(StrokeJoin.Round)
  canvas.drawPath(path, paint)
}

/** Tudo o que está por cima da foto, em pixels da imagem inteira. */
export function drawLayers(canvas: SkCanvas, layers: Layer[], image: Size): void {
  for (const layer of layers) {
    if (isPlaced(layer)) drawItem(canvas, layer, image)
    else drawStroke(canvas, layer, image)
  }
}

function drawPhoto(canvas: SkCanvas, photo: SkImage, natural: Size, { image, scale }: OutputPlan, state: EditState): void {
  const whole = Skia.XYWHRect(0, 0, natural.width, natural.height)
  const centered = Skia.XYWHRect(-natural.width / 2, -natural.height / 2, natural.width, natural.height)
  canvas.save()
  canvas.translate(image.width / 2, image.height / 2)
  canvas.rotate(state.turns * 90, 0, 0)
  if (state.flip) canvas.scale(-1, 1)
  // Só reduzindo valem as cópias menores (mipmaps), que gastam mais um terço de memória.
  canvas.drawImageRectOptions(photo, whole, centered, FilterMode.Linear, scale < 1 ? MipmapMode.Linear : MipmapMode.None)
  canvas.restore()
}

/** A foto com tudo aplicado, no canvas do tamanho do resultado. */
export function renderScene(canvas: SkCanvas, photo: SkImage, natural: Size, plan: OutputPlan, state: EditState): void {
  canvas.scale(plan.scale, plan.scale)
  canvas.translate(-plan.crop.x, -plan.crop.y)
  drawPhoto(canvas, photo, natural, plan, state)
  drawLayers(canvas, state.layers, plan.image)
}
