import { Canvas, Path } from '@shopify/react-native-skia'
import { useEffect } from 'react'
import { StyleSheet, View } from 'react-native'
import { useSharedValue, withTiming } from 'react-native-reanimated'
import { useLayoutSize } from '../../chat/hooks/useLayoutSize'
import { LASER_MS, mediaRect, strokeLook, strokePath, type DrawStroke, type Rect } from '../lib/drawing'
import { useDrawingStore, visibleStrokes } from '../store/drawingStore'
import { DEFAULT_ASPECT, useLiveAspectStore } from '../store/liveAspectStore'

type Line = Pick<DrawStroke, 'tool' | 'color' | 'width' | 'points'>

/** Um traço, na escala da imagem que está na tela. */
export function StrokeLine({ stroke, rect }: { stroke: Line; rect: Rect }) {
  const { strokeWidth, opacity, cap } = strokeLook(stroke)
  return <Path path={strokePath(stroke.points, rect)} color={stroke.color} style="stroke" strokeWidth={strokeWidth} strokeCap={cap} strokeJoin="round" opacity={opacity} />
}

/** O laser apaga aos poucos desde que chega (o relógio de quem desenhou pode estar errado). */
function LaserLine({ stroke, rect }: { stroke: Line; rect: Rect }) {
  const opacity = useSharedValue(1)
  useEffect(() => {
    opacity.value = withTiming(0, { duration: LASER_MS })
  }, [opacity])
  const { strokeWidth } = strokeLook(stroke)
  return <Path path={strokePath(stroke.points, rect)} color={stroke.color} style="stroke" strokeWidth={strokeWidth} strokeCap="round" strokeJoin="round" opacity={opacity} />
}

export const useLiveAspect = (sharerId: string): number => useLiveAspectStore((s) => s.byUser[sharerId] ?? DEFAULT_ASPECT)

/** Os desenhos de todo mundo por cima da transmissão. Não recebe toque. */
export function DrawCanvas({ sharerId }: { sharerId: string }) {
  const { size, onLayout } = useLayoutSize()
  const strokes = useDrawingStore(visibleStrokes(sharerId))
  const rect = mediaRect(size, useLiveAspect(sharerId))
  return (
    <View pointerEvents="none" onLayout={onLayout} style={StyleSheet.absoluteFill}>
      {strokes.length > 0 ? (
        <Canvas testID="desenhos" style={StyleSheet.absoluteFill}>
          {strokes.map((s) => (s.tool === 'laser' ? <LaserLine key={s.id} stroke={s} rect={rect} /> : <StrokeLine key={s.id} stroke={s} rect={rect} />))}
        </Canvas>
      ) : null}
    </View>
  )
}
