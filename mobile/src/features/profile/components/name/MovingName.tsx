import { useState, type ReactNode } from 'react'
import { Animated, StyleSheet, View } from 'react-native'
import { useNameClock } from '../../hooks/nameClock'
import { nameGraphemes } from '../../lib/name/nameInk'
import type { NameLook } from '../../lib/name/nameLook'
import * as motion from '../../lib/name/nameMotion'
import { Bands } from './StillName'
import { NameText, type NameParts } from './NameText'

type LookOf<K extends NameLook['kind']> = Extract<NameLook, { kind: K }>
type Props<K extends NameLook['kind']> = { look: LookOf<K>; moving: boolean } & NameParts
type LettersProps = { color?: string } & NameParts

const tint = (color?: string) => (color ? { color } : null)

/** Aparece e some por cima do que está embaixo. */
function Fading({ beatMs, children }: { beatMs: number; children: ReactNode }) {
  const clock = useNameClock(beatMs * 2)
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: clock.interpolate(motion.sampled(motion.breath)) }]}>
      {children}
    </Animated.View>
  )
}

/** Arco-íris, degradê animado e cintilante. */
export function FlowName({ look, moving, name, text, box, lines }: Props<'flow'>) {
  const parts = { name, lines, stops: look.stops, style: text }
  return (
    <View style={box}>
      <NameText {...parts} window={look.rest} />
      {moving ? (
        <Fading beatMs={look.beatMs}>
          <NameText {...parts} copy window={look.ahead} />
        </Fading>
      ) : null}
    </View>
  )
}

/** Fogo e cromado. O texto de baixo dá o tamanho e a sombra; as fatias pintam por cima. */
export function BandsName({ look, moving, name, text, box, lines }: Props<'bands'>) {
  const parts = { name, text, lines }
  return (
    <View style={box}>
      <NameText name={name} lines={lines} style={[text, tint(look.bands[0][1])]} shadow={look.shadow} />
      <Bands {...parts} bands={look.bands} />
      {look.ahead && moving ? (
        <Fading beatMs={look.beatMs ?? 1000}>
          <Bands {...parts} bands={look.ahead} />
        </Fading>
      ) : null}
    </View>
  )
}

export function PulseName({ color, name, text, box, lines }: LettersProps) {
  const opacity = useNameClock(motion.PULSE_MS).interpolate(motion.pulseOpacity)
  return (
    <Animated.View style={[box, { opacity }]}>
      <NameText name={name} lines={lines} style={[text, tint(color)]} />
    </Animated.View>
  )
}

/** Neon pulsante: o brilho fixo no texto e um mais forte por baixo que pisca (parado, fica aceso). */
export function GlowName({ look, moving, name, text, box, lines }: Props<'glow'>) {
  const strong = <NameText copy name={name} lines={lines} style={[text, { color: look.color }]} shadow={{ color: look.color, blur: 16 }} />
  return (
    <View style={box}>
      {moving ? <Flicker>{strong}</Flicker> : strong}
      <NameText name={name} lines={lines} style={[text, { color: '#ffffff' }]} shadow={{ color: look.color, blur: 6 }} />
    </View>
  )
}

function Flicker({ children }: { children: ReactNode }) {
  const opacity = useNameClock(motion.GLOW_MS).interpolate(motion.glowOpacity)
  return <Animated.View style={[StyleSheet.absoluteFill, { opacity }]}>{children}</Animated.View>
}

const GHOSTS = [
  { ghost: '#ff2a6d', side: 1, clip: { top: 0, height: '52%' }, whole: { top: 0, height: '192.3%' } },
  { ghost: '#05d9e8', side: -1, clip: { top: '52%', height: '48%' }, whole: { top: '-108.3%', height: '208.3%' } }
] as const

/** Glitch: a metade de cima em vermelho e a de baixo em ciano piscam deslocadas num trecho curto do ciclo. */
export function GlitchName({ color, name, text, box, lines }: LettersProps) {
  const clock = useNameClock(motion.GLITCH_MS)
  const opacity = clock.interpolate(motion.glitchOpacity)
  return (
    <View style={box}>
      <NameText name={name} lines={lines} style={[text, tint(color)]} />
      {GHOSTS.map(({ ghost, side, clip, whole }) => (
        <Animated.View key={ghost} pointerEvents="none" style={[styles.slice, clip, { opacity, transform: [{ translateX: clock.interpolate(motion.glitchX(side)) }] }]}>
          <View style={[styles.whole, whole]}>
            <NameText copy name={name} lines={lines} style={[text, { color: ghost }]} />
          </View>
        </Animated.View>
      ))}
    </View>
  )
}

/** Onda: cada letra sobe depois da anterior. O leitor de tela lê o nome inteiro, não letra por letra. */
export function WaveName({ color, name, text, box, size }: LettersProps) {
  const clock = useNameClock(motion.WAVE_MS)
  return (
    <View accessible accessibilityRole="text" accessibilityLabel={name} style={[box, styles.letters]}>
      {nameGraphemes(name).map((letter, i) => (
        <Animated.Text key={i} style={[text, tint(color), { transform: [{ translateY: clock.interpolate(motion.waveLift(i, size)) }] }]}>
          {letter}
        </Animated.Text>
      ))}
    </View>
  )
}

// design-allow: a estrelinha é o próprio desenho do efeito, como no desktop.
const STAR = '✦'
const STARS = [
  { delay: 0, place: (size: number) => ({ top: 0, right: -0.55 * size }) },
  { delay: 0.5, place: (size: number) => ({ bottom: 0.05 * size, left: -0.45 * size }) }
] as const

function Stars({ size }: { size: number }) {
  const clock = useNameClock(motion.SPARKLE_MS)
  return STARS.map(({ delay, place }) => (
    <Animated.Text
      key={delay}
      accessible={false}
      importantForAccessibility="no"
      accessibilityElementsHidden
      style={[styles.star, { fontSize: size / 2, lineHeight: size / 2 + 2 }, place(size), { opacity: clock.interpolate(motion.twinkleOpacity(delay)), transform: [{ scale: clock.interpolate(motion.twinkleScale(delay)) }] }]}
    >
      {STAR}
    </Animated.Text>
  ))
}

/** Brilhos: duas estrelinhas em volta do nome. */
export function SparkleName({ color, name, text, box, lines, size }: LettersProps) {
  return (
    <View style={box}>
      <NameText name={name} lines={lines} style={[text, tint(color)]} />
      <Stars size={size} />
    </View>
  )
}

/** Digitando: a janela entra pela esquerda e o texto anda o mesmo tanto ao contrário, então ele fica parado e vai aparecendo. */
export function TypedName({ color, name, text, box, lines }: LettersProps) {
  const clock = useNameClock(motion.TYPING_MS)
  const [width, setWidth] = useState(0)
  const shift = motion.typingShift(nameGraphemes(name).length, width)
  return (
    <View style={[box, styles.window]}>
      <Animated.View onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)} style={[styles.window, { transform: [{ translateX: clock.interpolate(shift) }] }]}>
        <Animated.View style={{ transform: [{ translateX: clock.interpolate(motion.opposite(shift)) }] }}>
          <NameText name={name} lines={lines} style={[text, tint(color)]} />
        </Animated.View>
      </Animated.View>
    </View>
  )
}

const styles = StyleSheet.create({
  slice: { position: 'absolute', left: 0, right: 0, overflow: 'hidden' },
  whole: { position: 'absolute', left: 0, right: 0 },
  letters: { flexDirection: 'row', overflow: 'hidden' },
  star: { position: 'absolute', color: '#fff6c2', textShadowColor: '#ffd84d', textShadowRadius: 4 },
  window: { overflow: 'hidden' }
})
