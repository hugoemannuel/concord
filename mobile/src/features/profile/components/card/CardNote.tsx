import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../../shared/theme/tokens'
import type { Ink } from '../../lib/profileInk'

// Tinta escura (fundo claro) = balão claro, como o desktop no tema claro do cartão.
const LIGHT_BUBBLE = { backgroundColor: '#ffffff', borderColor: 'rgba(0,0,0,0.12)', color: '#1f2937' }

/** A nota (status) no balão ao lado da foto, como no desktop e no Discord: duas bolinhas apontando para o avatar. */
export function CardNote({ note, ink = 'light' }: { note?: string; ink?: Ink }) {
  const text = note?.trim()
  if (!text) return null
  const light = ink === 'dark'
  return (
    <View style={styles.wrap}>
      <View style={[styles.dot, styles.big, light && LIGHT_BUBBLE]} />
      <View style={[styles.dot, styles.small, light && LIGHT_BUBBLE]} />
      <Text testID="card-status" style={[styles.bubble, light && LIGHT_BUBBLE]} numberOfLines={4}>
        {text}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { flexShrink: 1, marginTop: 40, marginLeft: spacing.md },
  dot: { position: 'absolute', borderRadius: radius.pill, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgPrimary },
  big: { width: 12, height: 12, left: -10, top: 4 },
  small: { width: 6, height: 6, left: -16, top: -2 },
  bubble: {
    maxWidth: 190,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    backgroundColor: colors.bgPrimary,
    color: colors.textNormal,
    fontSize: fontSize.xs,
    lineHeight: 16,
    overflow: 'hidden'
  }
})
