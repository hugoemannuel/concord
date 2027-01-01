import type { Size } from './cropBox'
import { containSize } from './cropBox'
import type { EditState } from './editState'
import { viewScale, type Viewport } from './viewport'

/** Quantas vezes o tamanho da tela a prévia da foto tem: sobra nitidez para o recorte ampliado. */
const SHARPNESS = 2

/**
 * Onde a prévia da foto fica no palco. A caixa dela não muda com o recorte (só o `scale`): o Android abre a foto no
 * tamanho da caixa, e uma caixa ampliada estouraria a memória.
 */
export function photoPlacement(natural: Size, state: EditState, viewport: Viewport, room: Size) {
  const { image, view } = viewport
  const box = containSize(natural, { width: room.width * SHARPNESS, height: room.height * SHARPNESS })
  const scale = viewScale(viewport)
  const zoom = (natural.width * scale) / box.width
  return {
    ...box,
    left: (image.width / 2 - view.x) * scale - box.width / 2,
    top: (image.height / 2 - view.y) * scale - box.height / 2,
    // Da direita para a esquerda, como no canvas: espelha, depois gira.
    transform: [{ rotate: `${state.turns * 90}deg` }, { scaleX: state.flip ? -zoom : zoom }, { scaleY: zoom }]
  }
}
