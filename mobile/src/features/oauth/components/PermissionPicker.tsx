import { Ionicons } from '@expo/vector-icons'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import type { Permission } from '../api/authorization'

interface PermissionPickerProps {
  title: string
  permissions: Permission[]
  granted: string[]
  disabled?: boolean
  /** O que dizer quando não há nenhuma marcada. */
  emptyHint: string
  onToggle: (id: string) => void
}

/** As permissões que um programa (ou um token) vai ter, para marcar uma a uma. */
export function PermissionPicker({ title, permissions, granted, disabled = false, emptyHint, onToggle }: PermissionPickerProps) {
  return (
    <View>
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      {permissions.map(({ id, summary }) => {
        const checked = granted.includes(id)
        return (
          <Pressable
            key={id}
            accessibilityRole="checkbox"
            accessibilityLabel={summary}
            accessibilityState={{ checked, disabled }}
            disabled={disabled}
            onPress={() => onToggle(id)}
            style={({ pressed }) => [styles.row, pressed && styles.pressed, disabled && styles.disabled]}
          >
            <Ionicons name={checked ? 'checkbox' : 'square-outline'} size={24} color={checked ? colors.brand : colors.interactiveNormal} />
            <Text style={styles.summary}>{summary}</Text>
          </Pressable>
        )
      })}
      {granted.length === 0 && emptyHint ? (
        <Text accessibilityLiveRegion="polite" style={styles.hint}>
          {emptyHint}
        </Text>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  title: { marginBottom: spacing.xs, color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: '700', textTransform: 'uppercase' },
  row: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.md },
  pressed: { backgroundColor: colors.bgAccent },
  disabled: { opacity: 0.6 },
  summary: { flex: 1, color: colors.textNormal, fontSize: fontSize.sm },
  hint: { color: colors.textWarning, fontSize: fontSize.sm }
})
