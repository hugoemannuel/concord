import { Animated, StyleSheet, View } from 'react-native'
import { natalDecor } from '../../../shared/theme/natalTheme'
import { useLoop } from '../hooks/useLoop'
import type { Stage } from '../lib/stage'
import { snowStrips, type SnowStrip } from '../lib/snowflakes'

/** Tela larga (tablet): o dobro de faixas, como no desktop. */
const WIDE = 640
const PER_STRIP = 6

/** Uma faixa: a mesma neve repetida em duas alturas de tela desce uma altura por volta, então a emenda não aparece. */
function Strip({ strip, stage: { h }, running }: { strip: SnowStrip; stage: Stage; running: boolean }) {
  const clock = useLoop(strip.duration * 1000, running)
  const translateY = clock.interpolate({ inputRange: [0, 1], outputRange: [-h, 0] })
  const translateX = clock.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, strip.drift, 0] })
  return (
    <Animated.View style={[styles.strip, { height: h * 2, transform: [{ translateX }, { translateY }] }]}>
      {[0, h].flatMap((offset) =>
        strip.flakes.map((flake, i) => (
          <View key={`${offset}-${i}`} style={[styles.flake, { left: `${flake.left}%`, top: offset + (flake.top / 100) * h, width: flake.size, height: flake.size, opacity: flake.opacity }]} />
        ))
      )}
    </Animated.View>
  )
}

/** Neve caindo por cima do app: poucas faixas, e só o deslocamento delas anima. Em segundo plano, para. */
export function Snowfall({ stage, running }: { stage: Stage; running: boolean }) {
  return (
    <View testID="natal-snow" pointerEvents="none" style={styles.snow}>
      {snowStrips(stage.w > WIDE ? 6 : 3, PER_STRIP).map((strip, i) => (
        <Strip key={i} strip={strip} stage={stage} running={running} />
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  snow: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  strip: { position: 'absolute', left: 0, right: 0, top: 0 },
  flake: { position: 'absolute', borderRadius: 999, backgroundColor: natalDecor.snow }
})
