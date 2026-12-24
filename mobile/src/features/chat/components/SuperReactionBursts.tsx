import { useEffect, useRef, useState, type ComponentRef } from 'react'
import { Animated, Easing, StyleSheet, Text, View } from 'react-native'
import { useReduceMotion } from '../../profile/hooks/pauseSignals'
import { colors } from '../../../shared/theme/tokens'
import { reactionEmojiId } from '../lib/emojiToken'
import { burstPieces, burstVisible, SUPER_BURST_MS, type Box, type BurstPiece } from '../lib/superBurst'
import { useSuperBurstStore, type SuperBurst } from '../store/superBurstStore'
import { ReactionEmoji } from './ReactionEmoji'

const PIECES = burstPieces()
const MAIN_SIZE = 52
/** Lado do emoji do servidor no texto da mensagem: daí em diante é escala. */
const CUSTOM_SIZE = 22

function BurstEmoji({ emoji, size }: { emoji: string; size: number }) {
  if (!reactionEmojiId(emoji)) return <Text style={{ fontSize: size }}>{emoji}</Text>
  return (
    <View style={{ transform: [{ scale: size / CUSTOM_SIZE }] }}>
      <ReactionEmoji emoji={emoji} />
    </View>
  )
}

function Piece({ time, emoji, piece }: { time: Animated.Value; emoji: string; piece: BurstPiece }) {
  const range = [piece.start, 1]
  const at = (from: number | string, to: number | string) => time.interpolate({ inputRange: range, outputRange: [from, to] as number[], extrapolate: 'clamp' })
  return (
    <Animated.View
      style={[
        styles.center,
        {
          opacity: time.interpolate({ inputRange: [piece.start, piece.start + 0.2, 0.6, 1], outputRange: [0, 1, 1, 0], extrapolate: 'clamp' }),
          transform: [{ translateX: at(0, piece.x) }, { translateY: at(0, piece.y) }, { rotate: at('0deg', `${piece.turn}deg`) }]
        }
      ]}
    >
      <BurstEmoji emoji={emoji} size={piece.size} />
    </Animated.View>
  )
}

/** O emoji grande que sobe, o anel que abre e os pedaços em roda (as mesmas medidas do desktop). */
function Burst({ burst, area }: { burst: SuperBurst; area: Box }) {
  const time = useRef(new Animated.Value(0)).current
  const { origin } = burst
  const visible = origin !== undefined && burstVisible(origin, area)
  useEffect(() => {
    if (!visible) return
    const animation = Animated.timing(time, { toValue: 1, duration: 1100, easing: Easing.out(Easing.quad), useNativeDriver: true })
    animation.start()
    return () => animation.stop()
  }, [visible, time])
  if (!visible) return null
  const main = (outputRange: number[]) => time.interpolate({ inputRange: [0, 0.25, 0.45, 1], outputRange })
  return (
    <View style={[styles.origin, { left: origin.x - area.x, top: origin.y - area.y }]}>
      <Animated.View
        style={[styles.center, styles.ring, { opacity: time.interpolate({ inputRange: [0, 0.55, 1], outputRange: [0.9, 0, 0] }), transform: [{ scale: time.interpolate({ inputRange: [0, 0.55, 1], outputRange: [0.2, 1.5, 1.5] }) }] }]}
      />
      {PIECES.map((piece, i) => (
        <Piece key={i} time={time} emoji={burst.emoji} piece={piece} />
      ))}
      <Animated.View style={[styles.center, { opacity: main([0, 1, 1, 0]), transform: [{ translateY: main([0, -14, -20, -48]) }, { scale: main([0.3, 1.25, 1, 0.8]) }] }]}>
        <BurstEmoji emoji={burst.emoji} size={MAIN_SIZE} />
      </Animated.View>
    </View>
  )
}

/** Tira a animação de cena no fim, tenha o chip aparecido ou não. */
function useFinish(id: number, reduce: boolean): void {
  useEffect(() => {
    const finish = () => useSuperBurstStore.getState().finish(id)
    const timer = setTimeout(finish, reduce ? 0 : SUPER_BURST_MS)
    return () => {
      clearTimeout(timer)
      finish()
    }
  }, [id, reduce])
}

function TimedBurst({ burst, area, reduce }: { burst: SuperBurst; area: Box; reduce: boolean }) {
  useFinish(burst.id, reduce)
  return reduce ? null : <Burst burst={burst} area={area} />
}

/** As super reações em cena, por cima do chat e sem receber toque. */
export function SuperReactionBursts() {
  const bursts = useSuperBurstStore((s) => s.bursts)
  const reduce = useReduceMotion()
  const ref = useRef<ComponentRef<typeof View>>(null)
  const [area, setArea] = useState<Box>({ x: 0, y: 0, width: 0, height: 0 })
  const measure = () => ref.current?.measureInWindow((x, y, width, height) => setArea({ x, y, width, height }))
  return (
    <View ref={ref} testID="super-bursts" onLayout={measure} pointerEvents="none" importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, styles.layer]}>
      {bursts.map((burst) => (
        <TimedBurst key={burst.id} burst={burst} area={area} reduce={reduce} />
      ))}
    </View>
  )
}

const BOX = 80

const styles = StyleSheet.create({
  layer: { overflow: 'hidden' },
  origin: { position: 'absolute', width: 0, height: 0 },
  center: { position: 'absolute', left: -BOX / 2, top: -BOX / 2, width: BOX, height: BOX, alignItems: 'center', justifyContent: 'center' },
  ring: { borderWidth: 3, borderColor: colors.textBrand, borderRadius: BOX / 2 }
})
