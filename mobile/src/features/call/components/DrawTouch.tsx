import { Canvas } from '@shopify/react-native-skia'
import { useRef, useState } from 'react'
import { StyleSheet, View, type GestureResponderEvent } from 'react-native'
import { useAuthStore } from '../../auth/store/authStore'
import { useLayoutSize } from '../../chat/hooks/useLayoutSize'
import { extendStroke, mediaRect, strokeUnder, toDrawPoint, type DrawPoint } from '../lib/drawing'
import { eraseStroke, sendStroke } from '../lib/drawingEvents'
import { strokesOf, useDrawingStore } from '../store/drawingStore'
import { StrokeLine, useLiveAspect } from './DrawCanvas'

const YES = (): boolean => true
const NO = (): boolean => false

/** Onde o dedo desenha, por cima da transmissão em tela cheia: o traço segue o dedo e é enviado ao soltar. */
export function DrawTouch({ sharerId }: { sharerId: string }) {
  const { size, onLayout } = useLayoutSize()
  const rect = mediaRect(size, useLiveAspect(sharerId))
  const pen = useDrawingStore((s) => s.pen)
  const [points, setPoints] = useState<DrawPoint[]>([])
  // O soltar pode chegar antes do último desenho na tela: quem envia é a referência.
  const current = useRef<DrawPoint[]>([])

  const draw = (next: DrawPoint[]): void => {
    current.current = next
    setPoints(next)
  }
  const erase = (at: DrawPoint): void => {
    const hit = strokeUnder(strokesOf(sharerId)(useDrawingStore.getState()), at, useAuthStore.getState().user?.id ?? '')
    if (hit) eraseStroke(sharerId, hit.id)
  }
  const onTouch = ({ nativeEvent }: GestureResponderEvent): void => {
    const at = toDrawPoint(nativeEvent.locationX, nativeEvent.locationY, rect)
    if (pen.tool === 'eraser') erase(at)
    else draw(extendStroke(current.current, at))
  }
  const finish = (): void => {
    sendStroke(sharerId, current.current)
    draw([])
  }
  return (
    <View
      testID="area-de-desenho"
      accessibilityLabel="Área de desenho"
      onLayout={onLayout}
      onStartShouldSetResponder={YES}
      onMoveShouldSetResponder={YES}
      onResponderTerminationRequest={NO}
      onResponderGrant={onTouch}
      onResponderMove={onTouch}
      onResponderRelease={finish}
      onResponderTerminate={finish}
      style={StyleSheet.absoluteFill}
    >
      {points.length > 0 ? (
        <Canvas pointerEvents="none" style={StyleSheet.absoluteFill}>
          <StrokeLine stroke={{ ...pen, points }} rect={rect} />
        </Canvas>
      ) : null}
    </View>
  )
}
