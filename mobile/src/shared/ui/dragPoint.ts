import type { GestureResponderEvent, ViewProps } from 'react-native'

type DragProps = Pick<
  ViewProps,
  | 'onTouchStart'
  | 'onStartShouldSetResponder'
  | 'onMoveShouldSetResponder'
  | 'onMoveShouldSetResponderCapture'
  | 'onResponderGrant'
  | 'onResponderMove'
  | 'onResponderRelease'
  | 'onResponderTerminate'
  | 'onResponderTerminationRequest'
>

interface DragOptions {
  /** O ponto do dedo, em dp, a partir do canto de cima da área (pode passar das bordas). */
  onPoint: (x: number, y: number) => void
  onEnd?: () => void
}

/** O que vale depois de a área pegar o toque: segue o dedo e a rolagem da folha não rouba (o `true` do grant). */
function following({ onPoint, onEnd }: DragOptions): DragProps {
  const at = ({ nativeEvent }: GestureResponderEvent): void => onPoint(nativeEvent.locationX, nativeEvent.locationY)
  return {
    onResponderGrant: (event) => {
      at(event)
      return true
    },
    onResponderMove: at,
    onResponderRelease: onEnd,
    onResponderTerminate: onEnd,
    onResponderTerminationRequest: () => false
  }
}

/**
 * Tocar e arrastar em qualquer direção dentro de uma área (seletor de cor). Pelo sistema de toque do próprio React
 * Native, que também vale dentro de um Modal. Os enfeites de dentro precisam de `pointerEvents="none"`: o ponto é
 * medido a partir de quem foi tocado.
 */
export function dragHandlers(options: DragOptions): DragProps {
  return { onStartShouldSetResponder: () => true, onMoveShouldSetResponder: () => true, ...following(options) }
}

export interface DragStart {
  x: number
  y: number
}

const SLOP = 6

/** O dedo andou mais para o lado do que para cima: é a régua, não a rolagem da tela. */
export function goesSideways(from: DragStart, to: DragStart): boolean {
  const dx = Math.abs(to.x - from.x)
  return dx > SLOP && dx > Math.abs(to.y - from.y)
}

/** Arrastar só para os lados (régua dentro de uma tela que rola). `start` guarda onde o dedo desceu entre um desenho e outro. */
export function sidewaysHandlers(start: DragStart, options: DragOptions): DragProps {
  const page = ({ nativeEvent }: GestureResponderEvent): DragStart => ({ x: nativeEvent.pageX, y: nativeEvent.pageY })
  return {
    onTouchStart: (event) => void Object.assign(start, page(event)),
    onMoveShouldSetResponderCapture: (event) => goesSideways(start, page(event)),
    ...following(options)
  }
}
