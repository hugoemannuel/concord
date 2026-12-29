import { Canvas, Picture, Skia, type SkPicture } from '@shopify/react-native-skia'
import { useEffect, useState } from 'react'
import { Animated, StyleSheet, View } from 'react-native'
import { useSharedValue } from 'react-native-reanimated'
import { natalDecor } from '../../../shared/theme/natalTheme'
import { fontSize } from '../../../shared/theme/tokens'
import { usePass } from '../hooks/useLoop'
import type { Burst } from '../lib/festiveShow'
import { burstLife, burstParticles, GAIN_GRACE_MS, type Spark } from '../lib/fireworks'
import type { GiftKind } from '../lib/giftDrop'
import { sparkFrame } from '../lib/sparkFrame'

/** O quadro das faíscas `ms` depois do estouro, com o centro no meio. */
function drawSparks(sparks: Spark[], half: number, ms: number): SkPicture {
  const recorder = Skia.PictureRecorder()
  const canvas = recorder.beginRecording(Skia.XYWHRect(0, 0, half * 2, half * 2))
  const paint = Skia.Paint()
  for (const spark of sparks) {
    const frame = sparkFrame(spark, ms)
    if (!frame) continue
    paint.setColor(Skia.Color(natalDecor.sparks[spark.color]))
    paint.setAlphaf(frame.alpha)
    canvas.drawCircle(half + frame.x, half + frame.y, frame.r, paint)
  }
  return recorder.finishRecordingAsPicture()
}

function Sparks({ burst }: { burst: Burst }) {
  const [sparks] = useState(() => burstParticles(burst.id, burst.kind))
  const half = Math.max(...sparks.map((s) => s.distance)) + 40
  const [first] = useState(() => drawSparks(sparks, half, 0))
  const picture = useSharedValue(first)
  useEffect(() => {
    const start = performance.now()
    let frame = requestAnimationFrame(function step() {
      const ms = performance.now() - start
      picture.value = drawSparks(sparks, half, ms)
      if (ms < burstLife(burst.kind)) frame = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(frame)
  }, [sparks, half, burst.kind, picture])
  return (
    <Canvas style={{ position: 'absolute', left: burst.x - half, top: burst.y - half, width: half * 2, height: half * 2 }}>
      <Picture picture={picture} />
    </Canvas>
  )
}

/** O clarão no ponto do toque; no dourado, cobre a tela. */
const FLASH: Record<GiftKind, { size: number; css: string }> = {
  comum: { size: 144, css: 'radial-gradient(circle at center, rgba(255, 244, 200, 0.95), rgba(255, 210, 90, 0.5) 40%, rgba(255, 210, 90, 0) 70%)' },
  raro: { size: 264, css: 'radial-gradient(circle at center, rgba(255, 255, 255, 0.98), rgba(143, 208, 255, 0.6) 40%, rgba(143, 208, 255, 0) 70%)' },
  dourado: { size: 900, css: 'radial-gradient(circle at center, rgba(255, 226, 140, 0.6), rgba(255, 171, 31, 0.2) 35%, rgba(255, 171, 31, 0) 65%)' }
}
const GAIN: Record<GiftKind, { color: string; size: number }> = {
  comum: { color: natalDecor.snow, size: fontSize.lg },
  raro: { color: natalDecor.rare, size: fontSize.xl },
  dourado: { color: natalDecor.gold, size: fontSize.xxl }
}
const noop = (): void => {}

/** Quanto o presente valeu: sobe do ponto do toque e some. */
function Gain({ burst, amount }: { burst: Burst; amount: number }) {
  const clock = usePass(1600, noop)
  const { color, size } = GAIN[burst.kind]
  const translateY = clock.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, -size, -size * 3] })
  return (
    <Animated.Text style={[styles.gain, { left: burst.x - 60, top: burst.y - size, color, fontSize: size, opacity: clock.interpolate({ inputRange: [0, 0.14, 0.75, 1], outputRange: [0, 1, 1, 0] }), transform: [{ translateY }] }]}>
      +{amount}
    </Animated.Text>
  )
}

/** Os fogos de um presente estourado, maiores quanto mais raro ele for. */
export function FireworkBurst({ burst, onEnd }: { burst: Burst; onEnd: () => void }) {
  // Fica um pouco além das faíscas: o número do servidor chega depois do toque.
  const clock = usePass(burstLife(burst.kind) + GAIN_GRACE_MS, onEnd)
  const { size, css } = FLASH[burst.kind]
  const flash = { opacity: clock.interpolate({ inputRange: [0, 0.25, 1], outputRange: [1, 0, 0] }), transform: [{ scale: clock.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0.3, 1, 1] }) }] }
  return (
    <View testID="natal-burst" pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Animated.View style={[styles.flash, { left: burst.x - size / 2, top: burst.y - size / 2, width: size, height: size, backgroundImage: css }, flash]} />
      <Sparks burst={burst} />
      {burst.gained === undefined ? null : <Gain burst={burst} amount={burst.gained} />}
    </View>
  )
}

const styles = StyleSheet.create({
  flash: { position: 'absolute' },
  gain: { position: 'absolute', width: 120, textAlign: 'center', fontWeight: '700', textShadowColor: 'rgba(0, 0, 0, 0.85)', textShadowRadius: 6 }
})
