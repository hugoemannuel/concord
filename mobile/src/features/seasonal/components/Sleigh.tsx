import { Animated, StyleSheet, View, type ImageSourcePropType } from 'react-native'
import { natalDecor } from '../../../shared/theme/natalTheme'
import { useLoop, usePass } from '../hooks/useLoop'
import type { FlybyPass } from '../lib/flyby'
import { phased, type Stop } from '../lib/loopStops'
import { poseStops, sleighPath, sleighWidth, type Stage } from '../lib/stage'

const common = require('../../../../assets/natal/treno.webp') as ImageSourcePropType
const throwing = require('../../../../assets/natal/treno-jogando.webp') as ImageSourcePropType
// O mesmo arquivo da cena do dia de Natal (features/festas).
const golden = require('../../../../assets/festas/treno-dourado.webp') as ImageSourcePropType

const GALLOP: Stop[] = [[0, -1], [0.5, 1], [1, -1]]
const DUST_MS = 1700
/** O rastro de estrelas: quanto cada uma fica para trás e cai, em px, e onde nasce. */
const DUST = [
  { top: 48, size: 5, back: -90, fall: 26 },
  { top: 70, size: 7, back: -120, fall: 34 },
  { top: 56, size: 5, back: -150, fall: 26 },
  { top: 64, size: 4, back: -90, fall: 40 },
  { top: 42, size: 6, back: -110, fall: 12 },
  { top: 76, size: 7, back: -70, fall: 50 }
]
/** Um terço das estrelas é branco. */
const dustColor = (i: number): string => (i % 3 === 2 ? natalDecor.snow : natalDecor.gold)

function Dust({ clock }: { clock: Animated.Value }) {
  return DUST.map(({ top, size, back, fall }, i) => {
    const turn = (stops: Stop[]) => clock.interpolate(phased(stops, i / DUST.length))
    const transform = [{ translateX: turn([[0, 0], [1, back]]) }, { translateY: turn([[0, 0], [1, fall]]) }, { scale: turn([[0, 0.4], [0.12, 1.15], [1, 0.25]]) }]
    const color = dustColor(i)
    return <Animated.View key={i} style={[styles.dust, { top: `${top}%`, width: size, height: size, backgroundColor: color, boxShadow: `0 0 6px ${color}`, opacity: turn([[0, 0], [0.12, 1], [0.65, 0.9], [1, 0]]), transform }]} />
  })
}

interface SleighProps {
  pass: FlybyPass
  stage: Stage
  onEnd: () => void
}

/** O trenó cruzando a tela em ondas, com o rastro de luz. Não recebe toque. */
export function Sleigh({ pass, stage, onEnd }: SleighProps) {
  const clock = usePass(pass.duration * 1000, onEnd)
  const gallop = useLoop(920, true).interpolate(phased(GALLOP, 0))
  const dust = useLoop(DUST_MS, true)
  const path = sleighPath(pass, stage)
  const width = sleighWidth(stage.w, pass.golden)
  const height = (width * (pass.golden ? 257 : 254)) / 720
  const tilt = clock.interpolate({ inputRange: path.tilt.inputRange, outputRange: path.tilt.outputRange.map((deg) => `${deg}deg`) })
  const throwNow = clock.interpolate(poseStops(pass.tosses ?? [], pass.duration))
  const rest = Animated.subtract(1, throwNow)
  return (
    <Animated.View testID="natal-sleigh" pointerEvents="none" style={[styles.track, { width, height, transform: [{ translateX: clock.interpolate(path.x) }, { translateY: clock.interpolate(path.y) }, { rotate: tilt }] }]}>
      {/* Voltando da direita, vira de lado. */}
      <View style={[StyleSheet.absoluteFill, { transform: [{ scaleX: pass.fromLeft ? pass.scale : -pass.scale }, { scaleY: pass.scale }] }]}>
        <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateY: Animated.multiply(gallop, 2) }] }]}>
          {pass.golden ? <View style={styles.halo} /> : null}
          <View style={styles.streak} />
          <Animated.Image source={pass.golden ? golden : common} resizeMode="contain" style={[{ width, height }, { opacity: rest }]} />
          {pass.tosses?.length ? <Animated.Image source={throwing} resizeMode="contain" style={[StyleSheet.absoluteFill, { width, height, opacity: throwNow }]} /> : null}
          <Dust clock={dust} />
        </Animated.View>
      </View>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  track: { position: 'absolute', left: 0, top: 0 },
  halo: { position: 'absolute', left: '-12%', right: '-12%', top: '-55%', bottom: '-55%', backgroundImage: 'radial-gradient(ellipse at center, rgba(255, 226, 140, 0.5), rgba(255, 171, 31, 0.2) 42%, rgba(255, 171, 31, 0) 68%)' },
  streak: { position: 'absolute', right: '78%', top: '46%', width: '62%', height: '26%', borderRadius: 999, opacity: 0.6, backgroundImage: 'linear-gradient(to left, rgba(255, 244, 200, 0.8), rgba(255, 210, 90, 0.3) 45%, rgba(255, 210, 90, 0))' },
  dust: { position: 'absolute', left: '3%', borderRadius: 999 }
})
