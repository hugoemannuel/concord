import type { ReactNode } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { darkColors, fontSize, radius, spacing } from '../../../shared/theme/tokens'

interface LiveThumbProps {
  name: string
  userId: string
  width: number
  onPress: () => void
  renderScreen: (userId: string) => ReactNode
}

/** Uma transmissão pequena, ao vivo, entre as que estou assistindo: tocar deixa ela grande. */
export function LiveThumb({ name, userId, width, onPress, renderScreen }: LiveThumbProps) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Focar transmissão de ${name}`} onPress={onPress} style={[styles.box, { width, height: (width * 9) / 16 }]}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {renderScreen(userId)}
      </View>
      <Text style={styles.name} numberOfLines={1}>
        {name}
      </Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  box: { justifyContent: 'flex-end', alignItems: 'flex-start', borderRadius: radius.md, overflow: 'hidden', backgroundColor: '#000' },
  name: { maxWidth: '100%', margin: spacing.xs, paddingHorizontal: spacing.xs, borderRadius: radius.sm, overflow: 'hidden', backgroundColor: 'rgba(0,0,0,0.55)', color: darkColors.white, fontSize: fontSize.xs, fontWeight: '600' }
})
