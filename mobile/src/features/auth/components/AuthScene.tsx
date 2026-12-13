import { Canvas, Circle, Group, LinearGradient, Path, RadialGradient, vec } from '@shopify/react-native-skia'
import { useEffect, useRef } from 'react'
import { Animated, Image, StyleSheet, Text, View } from 'react-native'
import { HAND_FONT, night } from '../../../shared/theme/tokens'

const logo = require('../../../../assets/icon.png')

/** Altura da cena acima da folha do formulário. */
export const SCENE_HEIGHT = 230

// Estrelas fixas: [x %, y px, raio]. Só enfeite.
const STARS: [number, number, number][] = [
  [8, 70, 1.4],
  [22, 118, 1],
  [36, 52, 1.2],
  [14, 176, 1],
  [48, 150, 1.3],
  [58, 34, 1],
  [70, 120, 1.1],
  [88, 186, 1.2],
  [94, 64, 1]
]

const LAMP = 132
const ARC = 'M58 30 C62 4 118 2 112 44 Q108 66 84 78'
const BULB = 'M-33 0a33 9 0 1 0 66 0a33 9 0 1 0 -66 0'

/** A luminária pendurada; `light` (0 a 1) é o brilho da lâmpada. */
function Lamp({ light }: { light: number }) {
  return (
    <Canvas style={styles.lampCanvas}>
      <Group transform={[{ scale: LAMP / 140 }]}>
        <Path path={ARC} color={night.ink} style="stroke" strokeWidth={10} strokeCap="round" />
        <Group transform={[{ translateX: 62 }, { translateY: 92 }, { rotate: Math.PI / 4 }]}>
          <Path path="M-36 0 A36 36 0 0 1 36 0 Z" color={night.ink} />
          <Path path={BULB} color={night.shade} />
          <Path path={BULB} color={night.light} opacity={light} />
          <Circle cx={0} cy={-42} r={9} color={night.ink} />
        </Group>
      </Group>
    </Canvas>
  )
}

/** Balança a luminária quando `shake` liga (erro ao enviar). */
function useSway(shake: boolean): Animated.AnimatedInterpolation<string> {
  const turn = useRef(new Animated.Value(0)).current
  useEffect(() => {
    if (!shake) return
    const step = (to: number) => Animated.timing(turn, { toValue: to, duration: 120, useNativeDriver: true })
    Animated.sequence([step(-9), step(7), step(-4), step(0)]).start()
  }, [shake, turn])
  return turn.interpolate({ inputRange: [-10, 10], outputRange: ['-10deg', '10deg'] })
}

/** Moldura torta, feixe e poça de luz, desenhados na largura da tela. */
function Room({ width, light }: { width: number; light: number }) {
  const w = width
  const h = SCENE_HEIGHT + 40
  const frame = `M${w * 0.05} ${h * 0.34} L${w * 0.84} ${h * 0.2} Q${w * 0.94} ${h * 0.19} ${w * 0.95} ${h * 0.3} L${w * 0.97} ${h} L${w * 0.03} ${h} L${w * 0.03} ${h * 0.4} Q${w * 0.03} ${h * 0.35} ${w * 0.05} ${h * 0.34} Z`
  const beam = `M${w - 70} ${92} L${w - 34} ${120} L${w * 0.5} ${h} L${w * 0.04} ${h} L${w * 0.04} ${h * 0.82} Z`
  return (
    <Canvas style={[StyleSheet.absoluteFill, { height: h }]}>
      <Circle cx={w * 0.78} cy={40} r={w * 0.7} opacity={light}>
        <RadialGradient c={vec(w * 0.78, 40)} r={w * 0.7} colors={['rgba(155,106,255,0.55)', 'rgba(155,106,255,0)']} />
      </Circle>
      {STARS.map(([x, y, r]) => (
        <Circle key={`${x}-${y}`} cx={(w * x) / 100} cy={y} r={r} color={night.text} opacity={0.6} />
      ))}
      <Path path={frame} color="rgba(42,14,133,0.4)" />
      <Path path={frame} color={night.frame} style="stroke" strokeWidth={3} strokeJoin="round" />
      <Path path={beam} opacity={light}>
        <LinearGradient
          start={vec(w - 50, 100)}
          end={vec(w * 0.3, h)}
          colors={['rgba(230,219,255,0.6)', 'rgba(185,150,255,0.18)', 'rgba(185,150,255,0)']}
        />
      </Path>
    </Canvas>
  )
}

interface AuthSceneProps {
  width: number
  light: number
  shake?: boolean
  note?: string
}

/** O topo das telas de conta: o quarto da landing à noite, com a marca e o bilhete. */
export function AuthScene({ width, light, shake = false, note }: AuthSceneProps) {
  const rotate = useSway(shake)
  return (
    <View style={styles.scene} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Room width={width} light={light} />
      <View style={styles.brand}>
        <Image source={logo} style={styles.logo} />
        <Text style={styles.brandText}>salinha</Text>
      </View>
      {note ? <Text style={styles.note}>{note}</Text> : null}
      <Animated.View testID="auth-lamp" style={[styles.lamp, { transform: [{ rotate }] }]}>
        <Lamp light={light} />
      </Animated.View>
    </View>
  )
}

const styles = StyleSheet.create({
  scene: { height: SCENE_HEIGHT, overflow: 'visible' },
  brand: { position: 'absolute', top: 18, left: 20, flexDirection: 'row', alignItems: 'center', gap: 10 },
  logo: { width: 32, height: 32, borderRadius: 8 },
  brandText: { color: night.text, fontSize: 20, fontWeight: '900', letterSpacing: -0.8 },
  note: {
    position: 'absolute',
    top: 96,
    left: 24,
    color: night.lilac,
    fontFamily: HAND_FONT,
    fontSize: 25,
    transform: [{ rotate: '-3deg' }]
  },
  lamp: { position: 'absolute', top: 0, right: 2, width: LAMP, height: LAMP },
  lampCanvas: { width: LAMP, height: LAMP }
})
