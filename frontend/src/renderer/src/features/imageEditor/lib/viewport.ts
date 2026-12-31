// O que aparece no palco: a foto inteira ao recortar; fora disso, só o pedaço que vai ser enviado.
import { containSize, pixelBox, type Box, type Point, type Size } from './cropBox'
import { orientedSize, type EditState } from './editState'

export interface Viewport {
  /** A imagem inteira, já girada, em pixels do original. */
  image: Size
  /** O pedaço à vista, em pixels da imagem. */
  view: Box
  /** O palco na tela. */
  stage: Size
}

export function viewportOf(natural: Size, state: EditState, room: Size, whole: boolean): Viewport {
  const image = orientedSize(natural, state.turns)
  const view = whole ? { x: 0, y: 0, w: image.width, h: image.height } : pixelBox(state.crop, image)
  return { image, view, stage: containSize({ width: view.w, height: view.h }, room) }
}

/** Pixels da tela por pixel da imagem. */
export const viewScale = ({ view, stage }: Viewport): number => stage.width / view.w

/** Um ponto do palco → de 0 a 1 dentro da imagem inteira. */
export function toImagePoint({ image, view, stage }: Viewport, at: Point): Point {
  return {
    x: (view.x + (at.x / stage.width) * view.w) / image.width,
    y: (view.y + (at.y / stage.height) * view.h) / image.height
  }
}
