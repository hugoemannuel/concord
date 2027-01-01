// Mede e desenha com o Skia as peças que ficam por cima da foto. O Paragraph troca de fonte sozinho: emoji e acento
// saem mesmo quando a fonte do sistema não os tem.
import { FilterMode, FontWeight, MipmapMode, Skia, TextAlign, type SkCanvas, type SkParagraph } from '@shopify/react-native-skia'
import type { Size } from './cropBox'
import type { PictureLayer, PlacedLayer, TextLayer } from './layers'
import { pictureBox } from './pictureLayer'
import { fontPx, LINE_HEIGHT, readableOn, textBox, textLines } from './texts'

/** Mais largo do que qualquer linha: a quebra já vem pronta de `textLines`. */
const NO_WRAP = 100_000

function paragraphOf(layer: TextLayer, image: Size): { paragraph: SkParagraph; written: Size; px: number } {
  const px = fontPx(layer, image)
  const shadow = { color: Skia.Color('rgba(0, 0, 0, 0.6)'), blurRadius: px * 0.15, offset: { x: 0, y: 0 } }
  const paragraph = Skia.ParagraphBuilder.Make({ textAlign: TextAlign.Center })
    .pushStyle({
      color: Skia.Color(layer.filled ? readableOn(layer.color) : layer.color),
      fontFamilies: ['sans-serif'],
      fontSize: px,
      fontStyle: { weight: FontWeight.SemiBold },
      heightMultiplier: LINE_HEIGHT,
      halfLeading: true,
      ...(layer.filled ? {} : { shadows: [shadow] })
    })
    .addText(textLines(layer.text).join('\n'))
    .build()
  paragraph.layout(NO_WRAP)
  // Um pixel de folga: na largura exata, o arredondamento quebraria a linha.
  const width = Math.ceil(paragraph.getLongestLine()) + 1
  paragraph.layout(width)
  return { paragraph, written: { width, height: paragraph.getHeight() }, px }
}

/** O tamanho da peça sem girar, em pixels da imagem. */
export function itemSize(layer: PlacedLayer, image: Size): Size {
  if (layer.kind === 'picture') return pictureBox(layer, image)
  const { written, px } = paragraphOf(layer, image)
  return textBox(written, px)
}

function drawText(canvas: SkCanvas, layer: TextLayer, image: Size): void {
  const { paragraph, written, px } = paragraphOf(layer, image)
  if (layer.filled) {
    const { width, height } = textBox(written, px)
    const paint = Skia.Paint()
    paint.setAntiAlias(true)
    paint.setColor(Skia.Color(layer.color))
    canvas.drawRRect(Skia.RRectXY(Skia.XYWHRect(-width / 2, -height / 2, width, height), px * 0.3, px * 0.3), paint)
  }
  paragraph.paint(canvas, -written.width / 2, -written.height / 2)
}

function drawPicture(canvas: SkCanvas, layer: PictureLayer, image: Size): void {
  const { width, height } = pictureBox(layer, image)
  const from = Skia.XYWHRect(0, 0, layer.picture.width(), layer.picture.height())
  const to = Skia.XYWHRect(-width / 2, -height / 2, width, height)
  canvas.drawImageRectOptions(layer.picture, from, to, FilterMode.Linear, MipmapMode.Linear)
}

export function drawItem(canvas: SkCanvas, layer: PlacedLayer, image: Size): void {
  canvas.save()
  canvas.translate(layer.x * image.width, layer.y * image.height)
  canvas.rotate((layer.angle * 180) / Math.PI, 0, 0)
  if (layer.kind === 'text') drawText(canvas, layer, image)
  else drawPicture(canvas, layer, image)
  canvas.restore()
}
