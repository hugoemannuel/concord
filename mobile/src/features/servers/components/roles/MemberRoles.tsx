import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { showToast } from '../../../../shared/store/toastStore'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../../shared/theme/tokens'
import { ModalSheet } from '../../../../shared/ui/ModalSheet'
import { canRemoveRole } from '../../lib/memberSettings'
import { actionErrorMessage } from '../../lib/permissionErrors'
import type { Role } from '../../lib/permissions'
import { toggleMemberRole } from '../../lib/roleActions'
import { sortRoles } from '../../lib/roleList'
import { RoleDot } from './RoleDot'

interface MemberRolesProps {
  serverId: string
  userId: string
  /** Nome do membro (para os rótulos de acessibilidade). */
  name: string
  roles: Role[]
  memberRoleIds?: string[]
  /** Cargos que quem está vendo pode dar ou tirar. */
  assignable: Role[]
  /** Pode dar e tirar cargos deste membro. */
  editable: boolean
}

/** Cargos de um membro na aba Membros: as pílulas (com o × quando dá para tirar) e o "+" para dar mais (o MemberRolesEditor do desktop). */
export function MemberRoles({ serverId, userId, name, roles, memberRoleIds, assignable, editable }: MemberRolesProps) {
  const [picking, setPicking] = useState(false)
  const own = sortRoles(roles.filter((r) => !r.is_default && memberRoleIds?.includes(r.id)))
  const toggle = (roleId: string, has: boolean): void => {
    toggleMemberRole(serverId, userId, roleId, has).catch((err: unknown) => showToast(actionErrorMessage(err, 'Não foi possível mudar o cargo da pessoa.'), 'error'))
  }
  if (own.length === 0 && !(editable && assignable.length > 0)) return null
  return (
    <View style={styles.chips}>
      {own.map((role) => {
        const removable = canRemoveRole(editable, assignable, role.id)
        return (
          <View key={role.id} style={styles.chip}>
            <RoleDot color={role.color} size={10} />
            <Text style={styles.chipText}>{role.name}</Text>
            {removable ? (
              <Pressable accessibilityRole="button" accessibilityLabel={`Tirar o cargo ${role.name} de ${name}`} hitSlop={8} onPress={() => toggle(role.id, true)}>
                <Ionicons name="close" size={14} color={colors.textMuted} />
              </Pressable>
            ) : null}
          </View>
        )
      })}
      {editable && assignable.length > 0 ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`Dar um cargo a ${name}`} onPress={() => setPicking(true)} style={({ pressed }) => [styles.chip, styles.add, pressed && styles.pressed]}>
          <Ionicons name="add" size={16} color={colors.textMuted} />
        </Pressable>
      ) : null}
      {picking ? (
        <ModalSheet title={`Cargos de ${name}`} onClose={() => setPicking(false)}>
          <View style={styles.options}>
            {assignable.map((role) => {
              const has = !!memberRoleIds?.includes(role.id)
              return (
                <Pressable key={role.id} accessibilityRole="checkbox" accessibilityLabel={role.name ?? 'Cargo'} accessibilityState={{ checked: has }} onPress={() => toggle(role.id, has)} style={({ pressed }) => [styles.option, pressed && styles.pressed]}>
                  <RoleDot color={role.color} />
                  <Text style={styles.optionText} numberOfLines={1}>
                    {role.name}
                  </Text>
                  <Ionicons name={has ? 'checkbox' : 'square-outline'} size={20} color={has ? colors.brand : colors.interactiveMuted} />
                </Pressable>
              )
            })}
          </View>
        </ModalSheet>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, paddingLeft: 36 + spacing.md },
  chip: { minHeight: 28, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: spacing.sm, borderRadius: radius.md, backgroundColor: 'rgba(255,255,255,0.06)' },
  chipText: { color: colors.textNormal, fontSize: fontSize.xs, fontWeight: '500' },
  add: { minWidth: 32, justifyContent: 'center' },
  pressed: { opacity: 0.75 },
  options: { borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.bgInput },
  option: { minHeight: MIN_TOUCH + 4, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg },
  optionText: { flex: 1, color: colors.textNormal, fontSize: fontSize.md }
})
