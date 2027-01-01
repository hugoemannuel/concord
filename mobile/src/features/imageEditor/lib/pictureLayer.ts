// A figurinha (ou emoji) por cima da foto: tamanho inicial e a caixa dela.
import type { Box, Size } from './cropBox'
import { newLayerId, type Picture, type PictureLayer } from './layers'
import { longSide, sizeInView } from './texts'

/** Uma figurinha nova, no meio do que está à vista e com 30% dele. */
export function newPicture(crop: Box, view: Box, image: Size, picked: { picture: Picture; label: string }): PictureLayer {
  return {
    kind: 'picture',
    id: newLayerId(),
    ...picked,
    aspect: picked.picture.width() / picked.picture.height(),
    x: crop.x + crop.w / 2,
    y: crop.y + crop.h / 2,
    size: sizeInView(0.3, view, image),
    angle: 0
  }
}

/** O tamanho em pixels da imagem: `size` é o lado maior da figurinha. */
export function pictureBox({ size, aspect }: PictureLayer, image: Size): Size {
  const long = Math.max(1, size * longSide(image))
  return { width: aspect >= 1 ? long : long * aspect, height: aspect >= 1 ? long / aspect : long }
}
