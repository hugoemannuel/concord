import { Ionicons } from '@expo/vector-icons'
import { useState, type ReactNode } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, spacing } from '../theme/tokens'

/** Um bloco recolhido: o título abre e fecha o conteúdo (o Fold do desktop). */
export function Fold({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <View>
      <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ expanded: open }} onPress={() => setOpen((o) => !o)} style={styles.head}>
        <Ionicons name={open ? 'chevron-down' : 'chevron-forward'} size={18} color={colors.interactiveNormal} />
        <Text style={styles.title}>{title}</Text>
      </Pressable>
      {open ? children : null}
    </View>
  )
}

const styles = StyleSheet.create({
  head: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { flex: 1, color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' }
})
