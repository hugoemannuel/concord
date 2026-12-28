import { useEffect, useState } from 'react'
import { Animated, Pressable, StyleSheet, View, type ImageSourcePropType } from 'react-native'
import { MIN_TOUCH } from '../../../shared/theme/tokens'
import { usePass } from '../hooks/useLoop'
import type { Gift, GiftKind } from '../lib/giftDrop'
import { giftPath, type Stage } from '../lib/stage'

const COMMON = [
  require('../../../../assets/natal/presente-1.webp'),
  require('../../../../assets/natal/presente-2.webp'),
  require('../../../../assets/natal/presente-3.webp'),
  require('../../../../assets/natal/presente-4.webp')
] as ImageSourcePropType[]
const SPECIAL: Partial<Record<GiftKind, ImageSourcePropType>> = {
  raro: require('../../../../assets/natal/raro-presente.webp') as ImageSourcePropType,
  dourado: require('../../../../assets/natal/dourado-presente.webp') as ImageSourcePropType
}
/** A luz em volta do raro e do dourado. */
const AURA: Partial<Record<GiftKind, string>> = {
  raro: 'radial-gradient(circle at center, rgba(143, 208, 255, 0.7), rgba(98, 198, 255, 0.24) 42%, rgba(98, 198, 255, 0) 68%)',
  dourado: 'radial-gradient(circle at center, rgba(255, 236, 160, 0.85), rgba(255, 171, 31, 0.32) 40%, rgba(255, 171, 31, 0) 68%)'
}

interface GiftBoxProps {
  gift: Gift
  stage: Stage
  onLand: () => void
  onPop: (x: number, y: number) => void
}

function Falling({ gift, stage, onLand, onPop }: GiftBoxProps) {
  const clock = usePass(gift.duration * 1000, onLand)
  const path = giftPath(gift, stage)
  const rotate = clock.interpolate({ inputRange: path.turn.inputRange, outputRange: path.turn.outputRange.map((deg) => `${deg}deg`) })
  const box = { left: path.left, top: path.top, width: gift.size, height: gift.size }
  const aura = AURA[gift.kind]
  return (
    <Animated.View style={[styles.gift, box, { transform: [{ translateX: clock.interpolate(path.x) }, { translateY: clock.interpolate(path.y) }, { rotate }, { scale: clock.interpolate(path.scale) }] }]}>
      {aura ? <View pointerEvents="none" style={[styles.aura, { backgroundImage: aura }]} /> : null}
      <Pressable testID={`gift-${gift.id}`} accessible={false} hitSlop={Math.max(0, (MIN_TOUCH - gift.size) / 2)} onPressIn={(e) => onPop(e.nativeEvent.pageX, e.nativeEvent.pageY)}>
        <Animated.Image source={SPECIAL[gift.kind] ?? COMMON[gift.art % COMMON.length]} resizeMode="contain" style={{ width: gift.size, height: gift.size }} />
      </Pressable>
    </Animated.View>
  )
}

/** Um presente caindo, o único enfeite que recebe toque. Espera a vez dele fora de cena. */
export function GiftBox(props: GiftBoxProps) {
  const { delay } = props.gift
  const [out, setOut] = useState(delay === 0)
  useEffect(() => {
    const timer = setTimeout(() => setOut(true), delay * 1000)
    return () => clearTimeout(timer)
  }, [delay])
  return out ? <Falling {...props} /> : null
}

const styles = StyleSheet.create({
  gift: { position: 'absolute' },
  aura: { position: 'absolute', left: '-55%', right: '-55%', top: '-55%', bottom: '-55%' }
})
