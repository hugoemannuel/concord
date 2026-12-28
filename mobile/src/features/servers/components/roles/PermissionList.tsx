import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../../shared/theme/tokens'
import { SwitchRow } from '../../../../shared/ui/SwitchRow'
import { PERMISSION_GROUPS, type PermissionGroup } from '../../lib/permissionCatalog'
import { computeItemState, nextPermissionsValue } from '../../lib/permissionSwitches'
import { has, Perm } from '../../lib/permissions'

interface PermissionListProps {
  /** Permissões ligadas (bits). */
  value: number
  onChange: (next: number) => void
  /** Pode ligar/desligar esse bit? Quem não tem uma permissão não a dá a outros. */
  canToggle: (bit: number) => boolean
  /** Motivo visível quando o switch Administrador está bloqueado (ex.: atribuição automática). */
  adminBlockedReason?: string
  groups?: PermissionGroup[]
}

/** Um interruptor por permissão, agrupados (Administrador, Geral, Membros, Texto, Voz): o PermissionSwitches do desktop. */
export function PermissionList({ value, onChange, canToggle, adminBlockedReason, groups = PERMISSION_GROUPS }: PermissionListProps) {
  const isAdminActive = has(value, Perm.ADMINISTRATOR)
  return (
    <View style={styles.groups}>
      {groups.map((group) => (
        <View key={group.title} style={styles.group}>
          <Text accessibilityRole="header" style={styles.title}>
            {group.title}
          </Text>
          <View style={styles.box}>
            {group.permissions.map((p) => {
              const bit = Perm[p.name]
              const isCurrentAdmin = p.name === 'ADMINISTRATOR'
              const { allowed, checked, title } = computeItemState(bit, isCurrentAdmin, isAdminActive, value, canToggle, adminBlockedReason)
              return (
                <View key={p.name} style={[styles.item, !allowed && styles.locked]}>
                  <SwitchRow title={p.label} description={title ? `${p.description} ${title}` : p.description} value={checked} disabled={!allowed} onChange={(on) => onChange(nextPermissionsValue(value, bit, isCurrentAdmin, on))} />
                </View>
              )
            })}
          </View>
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  groups: { gap: spacing.xl },
  group: { gap: spacing.sm },
  title: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  box: { borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle, overflow: 'hidden' },
  item: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.borderSubtle },
  locked: { opacity: 0.5 }
})
