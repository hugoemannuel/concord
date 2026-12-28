import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'

/** Diretrizes do fórum: inteiras se curtas; longas abrem no "Ler tudo". */
export function ForumGuidelines({ text }: { text: string }) {
  const [open, setOpen] = useState(false)
  if (!text) return null
  const long = text.length > 180 || text.split('\n').length > 3
  return (
    <View style={styles.box}>
      <Text accessibilityRole="header" style={styles.title}>
        Diretrizes
      </Text>
      <Text style={styles.text} numberOfLines={long && !open ? 3 : undefined}>
        {text}
      </Text>
      {long ? (
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} style={styles.more}>
          <Text style={styles.link}>{open ? 'Mostrar menos' : 'Ler tudo'}</Text>
        </Pressable>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  box: { gap: spacing.xs, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgSurface },
  title: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '700', textTransform: 'uppercase' },
  text: { color: colors.textSecondary, fontSize: fontSize.sm, lineHeight: 20 },
  more: { minHeight: MIN_TOUCH, justifyContent: 'center' },
  link: { color: colors.textLink, fontSize: fontSize.sm, fontWeight: '500' }
})
