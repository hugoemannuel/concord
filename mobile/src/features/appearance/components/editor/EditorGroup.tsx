import { Ionicons } from '@expo/vector-icons'
import { useState, type ReactNode } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, spacing } from '../../../../shared/theme/tokens'
import type { Draft, UpdateDraft } from '../../store/themeEditorStore'

export interface GroupProps {
  draft: Draft
  update: UpdateDraft
}

/** Seção recolhível do editor de tema. Todas começam fechadas: o editor abre mostrando só a lista delas. */
export function EditorGroup({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <View style={styles.group}>
      <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} style={styles.head}>
        <Text style={styles.title}>{title}</Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textMuted} />
      </Pressable>
      {open ? <View style={styles.body}>{children}</View> : null}
    </View>
  )
}

export function Help({ children }: { children: ReactNode }) {
  return <Text style={styles.help}>{children}</Text>
}

const styles = StyleSheet.create({
  group: { borderBottomWidth: 1, borderBottomColor: colors.borderSubtle },
  head: { minHeight: MIN_TOUCH + 4, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  title: { flex: 1, color: colors.textStrong, fontSize: fontSize.md, fontWeight: '600' },
  body: { gap: spacing.md, paddingBottom: spacing.lg },
  help: { color: colors.textMuted, fontSize: fontSize.xs }
})
