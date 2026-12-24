import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import { useState } from 'react'
import { showToast } from '../../../../shared/store/toastStore'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../../shared/theme/tokens'
import { Avatar } from '../../../../shared/ui/Avatar'
import type { ServerMember } from '../../api/members'
import { actionErrorMessage } from '../../lib/permissionErrors'
import type { Role } from '../../lib/permissions'
import { toggleMemberRole } from '../../lib/roleActions'
import { isManagedRole } from '../../lib/roleList'
import type { ServerAccess } from '../../lib/serverAccess'
import { serverDisplayName } from '../../lib/serverNames'
import { useServerMembersStore } from '../../store/serverMembersStore'

const NONE: ServerMember[] = []
const nameOf = (m: ServerMember): string => serverDisplayName(m, m)

function MemberLine({ member, action, label, onPress }: { member: ServerMember; action?: string; label?: string; onPress?: () => void }) {
  const name = nameOf(member)
  return (
    <View style={styles.line}>
      <Avatar name={name} uri={member.avatar_url} size={28} />
      <Text style={styles.name} numberOfLines={1}>
        {name}
      </Text>
      {action && onPress ? (
        <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.action, pressed && styles.pressed]}>
          <Text style={styles.actionText}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  )
}

/** Aba "Membros" do cargo: quem tem o cargo e a busca para adicionar mais gente. */
export function RoleMembers({ serverId, role, manageable, access }: { serverId: string; role: Role; manageable: boolean; access: ServerAccess }) {
  const members = useServerMembersStore((s) => s.byServer[serverId] ?? NONE)
  const [query, setQuery] = useState('')
  const editable = manageable && !isManagedRole(role)
  const withRole = members.filter((m) => m.role_ids?.includes(role.id))
  const term = query.trim().toLowerCase()
  // Os cargos do dono só o próprio dono mexe.
  const candidates = members.filter((m) => !m.role_ids?.includes(role.id) && access.canEditRolesOf(m.user_id) && nameOf(m).toLowerCase().includes(term)).slice(0, 8)
  const run = (member: ServerMember, has: boolean): void => {
    toggleMemberRole(serverId, member.user_id, role.id, has).catch((err: unknown) => showToast(actionErrorMessage(err, 'Não foi possível mudar o cargo da pessoa.'), 'error'))
  }
  return (
    <View style={styles.tab}>
      {editable ? (
        <View style={styles.field}>
          <Text style={styles.label}>Adicionar membros</Text>
          <TextInput accessibilityLabel="Adicionar membros" placeholder="Buscar por nome" placeholderTextColor={colors.textFaint} value={query} onChangeText={setQuery} style={styles.search} />
          {term ? (
            <View style={styles.box}>
              {candidates.map((m) => (
                <MemberLine key={m.user_id} member={m} action="Adicionar" label={`Adicionar ${nameOf(m)}`} onPress={() => run(m, false)} />
              ))}
              {candidates.length === 0 ? <Text style={styles.empty}>Ninguém encontrado.</Text> : null}
            </View>
          ) : null}
        </View>
      ) : null}
      <Text style={styles.label}>Com este cargo — {withRole.length}</Text>
      {withRole.length === 0 ? <Text style={styles.empty}>Ninguém tem este cargo ainda.</Text> : null}
      <View style={styles.box}>
        {withRole.map((m) =>
          editable && access.canEditRolesOf(m.user_id) ? (
            <MemberLine key={m.user_id} member={m} action="Remover" label={`Remover ${nameOf(m)}`} onPress={() => run(m, true)} />
          ) : (
            <MemberLine key={m.user_id} member={m} />
          )
        )}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  tab: { gap: spacing.md },
  field: { gap: spacing.sm },
  label: { color: colors.textMuted, fontSize: fontSize.sm, fontWeight: '500' },
  search: { minHeight: MIN_TOUCH, paddingHorizontal: spacing.md, borderRadius: radius.md, backgroundColor: colors.bgInput, color: colors.textNormal, fontSize: fontSize.md },
  box: { borderRadius: radius.lg, overflow: 'hidden' },
  line: { minHeight: MIN_TOUCH + 4, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.sm },
  name: { flex: 1, color: colors.textNormal, fontSize: fontSize.md },
  action: { minHeight: 36, justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: radius.md, backgroundColor: 'rgba(255,255,255,0.08)' },
  pressed: { opacity: 0.75 },
  actionText: { color: colors.textNormal, fontSize: fontSize.sm, fontWeight: '500' },
  empty: { color: colors.textFaint, fontSize: fontSize.sm, paddingVertical: spacing.sm }
})
