import { useRef } from 'react'
import { StyleSheet, View, type GestureResponderEvent } from 'react-native'
import type { EditHistory } from '../hooks/useEditHistory'
import type { Point } from '../lib/cropBox'
import { extendStroke, type Pen } from '../lib/strokes'
import { toImagePoint, type Viewport } from '../lib/viewport'

const YES = (): boolean => true

/** Onde o dedo risca a foto. */
export function PenSurface({ viewport, history, pen }: { viewport: Viewport; history: EditHistory; pen: Pen }) {
  const points = useRef<Point[]>([])
  const { now, preview, settle } = history
  const draw = ({ nativeEvent }: GestureResponderEvent): void => {
    points.current = extendStroke(points.current, toImagePoint(viewport, { x: nativeEvent.locationX, y: nativeEvent.locationY }))
    preview({ ...now, layers: [...now.layers, { kind: 'stroke', ...pen, points: points.current }] })
  }
  return (
    <View
      testID="area-de-risco"
      accessibilityLabel="Área de desenho"
      onStartShouldSetResponder={YES}
      onMoveShouldSetResponder={YES}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(e) => {
        points.current = []
        draw(e)
        return true
      }}
      onResponderMove={draw}
      onResponderRelease={settle}
      onResponderTerminate={settle}
      style={StyleSheet.absoluteFill}
    />
  )
}
