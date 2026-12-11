import { Ionicons } from '@expo/vector-icons'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, spacing } from '../../../../shared/theme/tokens'
import { toggleRole } from '../../lib/channelForm'
import type { Role } from '../../lib/permissions'

interface RoleChecklistProps {
  label: string
  roles: Role[]
  roleIds: string[]
  onChange: (ids: string[]) => void
  /** O aviso quando o servidor ainda não tem cargos. */
  empty: string
}

/** Os cargos (sem o @everyone) com caixinha: quem pode ver o canal ou a categoria privada. */
export function RoleChecklist({ label, roles, roleIds, onChange, empty }: RoleChecklistProps) {
  const choosable = roles.filter((r) => !r.is_default)
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      {choosable.length === 0 ? <Text style={styles.empty}>{empty}</Text> : null}
      {choosable.map((r) => {
        const checked = roleIds.includes(r.id)
        return (
          <Pressable key={r.id} accessibilityRole="checkbox" accessibilityLabel={r.name ?? 'Cargo'} accessibilityState={{ checked }} onPress={() => onChange(toggleRole(roleIds, r.id, !checked))} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
            <Ionicons name={checked ? 'checkbox' : 'square-outline'} size={20} color={checked ? colors.brand : colors.interactiveMuted} />
            <Text style={styles.text} numberOfLines={1}>
              {r.name}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  field: { gap: spacing.xs },
  label: { color: colors.textMuted, fontSize: fontSize.sm, fontWeight: '500' },
  empty: { color: colors.textFaint, fontSize: fontSize.sm },
  row: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  pressed: { opacity: 0.75 },
  text: { flex: 1, color: colors.textNormal, fontSize: fontSize.md }
})
