import { Ionicons } from '@expo/vector-icons'
import { Image, StyleSheet, Text, View } from 'react-native'
import { useImageRetry } from '../../../shared/hooks/useImageRetry'
import { colors } from '../../../shared/theme/tokens'
import type { BadgeRarity } from '../api/badges'
import { badgeArt } from '../lib/badgeArt'
import { rarityMeta } from '../lib/badges'
import { medalNumber } from '../lib/coracaoMedal'

interface BadgeIconProps {
  category: string
  tier: number
  /** Lado em dp. */
  size: number
  rarity?: BadgeRarity
  /** Ainda não conquistado: apagado. */
  locked?: boolean
  /** badge.value: no Coração da Salinha, a posição vira a medalha do canto. */
  value?: number
}

/** Medalha dourada com a posição, no canto de baixo (igual ao desktop). */
function CoracaoMedal({ place, size }: { place: number; size: number }) {
  const side = Math.max(12, Math.round(size * 0.42))
  const offset = Math.round(size * 0.06)
  return (
    <View testID="coracao-medal" style={[styles.medal, { width: side, height: side, borderRadius: side / 2, right: -offset, bottom: -offset }]}>
      <Text style={[styles.medalText, { fontSize: Math.round(side * (place >= 10 ? 0.5 : 0.58)) }]}>{place}</Text>
    </View>
  )
}

/** A arte e, no Coração da Salinha com posição, a medalha com o número. */
export function BadgeIcon({ value, ...props }: BadgeIconProps) {
  const place = medalNumber(props.category, value)
  if (place === null) return <BadgeArt {...props} />
  return (
    <View style={{ width: props.size, height: props.size }}>
      <BadgeArt {...props} />
      <CoracaoMedal place={place} size={props.size} />
    </View>
  )
}

/** A arte de um tier ou, se ela falta ou não carrega, uma estrela na cor da raridade: nunca um quadro vazio. */
function BadgeArt({ category, tier, size, rarity, locked = false }: Omit<BadgeIconProps, 'value'>) {
  const art = badgeArt(category, tier)
  const { broken, onError } = useImageRetry(`${category}-${tier}`)
  if (art === undefined || broken) {
    return (
      <View testID="badge-estrela" accessibilityElementsHidden style={[styles.box, { width: size, height: size, opacity: locked ? 0.4 : 1 }]}>
        <Ionicons name="star" size={size * 0.8} color={rarityMeta(rarity).color} />
      </View>
    )
  }
  return <Image testID="badge-arte" accessibilityElementsHidden source={art} onError={onError} fadeDuration={0} style={{ width: size, height: size, opacity: locked ? 0.4 : 1 }} resizeMode="contain" />
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center' },
  medal: { position: 'absolute', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.bgSecondary, backgroundColor: colors.textWarning },
  medalText: { color: '#000', fontWeight: '800' }
})
