import { useRef } from 'react'
import type { GestureResponderEvent, ViewProps } from 'react-native'
import type { Point, Size } from '../lib/cropBox'

type DragProps = Pick<ViewProps, 'onStartShouldSetResponder' | 'onResponderGrant' | 'onResponderMove' | 'onResponderRelease' | 'onResponderTerminate' | 'onResponderTerminationRequest'>

const pageOf = ({ nativeEvent }: GestureResponderEvent): Point => ({ x: nativeEvent.pageX, y: nativeEvent.pageY })

/** Arrastar uma peça do palco: quanto andou desde o começo, de 0 a 1 do tamanho do palco. */
export function useDrag(stage: Size, onDrag: (delta: Point) => void, onEnd: () => void): DragProps {
  const from = useRef<Point>({ x: 0, y: 0 })
  return {
    onStartShouldSetResponder: () => true,
    onResponderGrant: (e) => {
      from.current = pageOf(e)
      return true
    },
    onResponderMove: (e) => {
      const at = pageOf(e)
      onDrag({ x: (at.x - from.current.x) / stage.width, y: (at.y - from.current.y) / stage.height })
    },
    onResponderRelease: onEnd,
    onResponderTerminate: onEnd,
    onResponderTerminationRequest: () => false
  }
}
