import { Ionicons } from '@expo/vector-icons'
import { memo, useMemo, useState } from 'react'
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import { usePullToRefresh } from '../../../../shared/hooks/usePullToRefresh'
import { useStableCallback } from '../../../../shared/hooks/useStableCallback'
import { colors, fontSize, MIN_TOUCH, radius, spacing, veil } from '../../../../shared/theme/tokens'
import { Avatar } from '../../../../shared/ui/Avatar'
import { useAuthStore } from '../../../auth/store/authStore'
import type { ServerMember } from '../../api/members'
import { memberRowAccess, nicknameNames } from '../../lib/memberSettings'
import type { ServerAccess } from '../../lib/serverAccess'
import { serverDisplayName } from '../../lib/serverNames'
import { useServerMembersStore } from '../../store/serverMembersStore'
import { useServersStore } from '../../store/serversStore'
import { BanSheet } from '../moderation/BanSheet'
import { KickSheet } from '../moderation/KickSheet'
import type { ModerationTarget, NicknameTarget } from '../moderation/moderationTarget'
import { NicknameSheet } from '../moderation/NicknameSheet'
import { TransferOwnershipSheet } from '../moderation/TransferOwnershipSheet'
import { canTransferTo } from '../../lib/ownershipTransfer'
import { MemberRoles } from '../roles/MemberRoles'
import { Perm, type Role } from '../../lib/permissions'
import { assignableRoles } from '../../lib/roleList'
import { useServerRolesStore } from '../../store/serverRolesStore'

const NONE: ServerMember[] = []
const NO_ROLES: Role[] = []
type Ask = 'kick' | 'ban' | 'nickname' | 'transfer'
type Dialog = { kind: 'kick' | 'ban' | 'transfer'; target: ModerationTarget } | { kind: 'nickname'; target: NicknameTarget } | null

// Nome no servidor (apelido, senão o de exibição); a busca acha pelos três.
const nameOf = (m: ServerMember): string => serverDisplayName(m, m)
export const memberMatches = (m: ServerMember, term: string): boolean => !term || [m.nickname, m.display_name, m.username].some((v) => v?.toLowerCase().includes(term))

function RowButton({ text, label, danger, onPress }: { text: string; label: string; danger?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.action, danger && styles.danger, pressed && styles.pressed]}>
      <Text style={[styles.actionText, danger && styles.dangerText]}>{text}</Text>
    </Pressable>
  )
}

interface RowProps {
  member: ServerMember
  /** O que quem está vendo pode, e quem é o dono: cada linha tira daí o que mostrar. */
  viewer: ServerAccess
  meId: string | undefined
  ownerId: string | undefined
  onAsk: (member: ServerMember, kind: Ask) => void
  serverId: string
  roles: Role[]
  assignable: Role[]
}

/** Uma linha: avatar, nome (com a coroa do dono), o @ e Apelido/Expulsar/Banir, cada um só para quem pode. */
const MemberRow = memo(function MemberRow({ member, viewer, meId, ownerId, onAsk, serverId, roles, assignable }: RowProps) {
  const name = nameOf(member)
  const isOwner = member.user_id === ownerId
  const access = memberRowAccess(viewer, member.user_id)
  // Só o dono, em outra pessoa que não é bot.
  const canTransfer = canTransferTo({ viewerIsOwner: viewer.isOwner, meId, member })
  const hasActions = access.nickname || access.kick || access.ban || canTransfer
  return (
    <View style={styles.row}>
      <View style={styles.identity}>
        <Avatar name={name} uri={member.avatar_url} size={36} />
        <View style={styles.names}>
          <View style={styles.nameLine}>
            <Text style={styles.name} numberOfLines={1}>
              {name}
            </Text>
            {isOwner ? <Ionicons name="ribbon" size={14} color={colors.yellow} accessibilityLabel="Dono do servidor" /> : null}
          </View>
          {member.username ? <Text style={styles.username}>@{member.username}</Text> : null}
        </View>
      </View>
      <MemberRoles serverId={serverId} userId={member.user_id} name={name} roles={roles} memberRoleIds={member.role_ids} assignable={assignable} editable={access.editRoles} />
      {hasActions ? (
        <View style={styles.actions}>
          {access.nickname ? <RowButton text="Apelido" label={`Apelido de ${name}`} onPress={() => onAsk(member, 'nickname')} /> : null}
          {canTransfer ? <RowButton text="Transferir posse" label={`Transferir posse para ${name}`} onPress={() => onAsk(member, 'transfer')} /> : null}
          {access.kick ? <RowButton text="Expulsar" label={`Expulsar ${name}`} onPress={() => onAsk(member, 'kick')} /> : null}
          {access.ban ? <RowButton text="Banir" label={`Banir ${name}`} danger onPress={() => onAsk(member, 'ban')} /> : null}
        </View>
      ) : null}
    </View>
  )
})

function ModerationDialog({ dialog, onClose }: { dialog: Dialog; onClose: () => void }) {
  if (!dialog) return null
  if (dialog.kind === 'kick') return <KickSheet target={dialog.target} onClose={onClose} />
  if (dialog.kind === 'ban') return <BanSheet target={dialog.target} onClose={onClose} />
  if (dialog.kind === 'transfer') return <TransferOwnershipSheet target={dialog.target} onClose={onClose} />
  return dialog.kind === 'nickname' ? <NicknameSheet target={dialog.target} onClose={onClose} /> : null
}

/** Membros do servidor: busca, os cargos e a moderação de cada um, respeitando a hierarquia. */
export function MembersSection({ serverId, access }: { serverId: string; access: ServerAccess }) {
  const loaded = useServerMembersStore((s) => s.byServer[serverId])
  const members = loaded ?? NONE
  const refreshControl = usePullToRefresh(() => useServerMembersStore.getState().load(serverId))
  const ownerId = useServersStore((s) => s.servers.find((sv) => sv.id === serverId)?.owner_id)
  const meId = useAuthStore((s) => s.user?.id)
  const roles = useServerRolesStore((s) => s.byServer[serverId] ?? NO_ROLES)
  const assignable = useMemo(
    () => assignableRoles(roles, { isOwner: access.isOwner, actorHighest: access.highest, canManageRoles: access.can(Perm.MANAGE_ROLES) }),
    [roles, access]
  )
  const [query, setQuery] = useState('')
  const [dialog, setDialog] = useState<Dialog>(null)
  const term = query.trim().toLowerCase()
  const shown = useMemo(() => members.filter((m) => memberMatches(m, term)), [members, term])

  const ask = useStableCallback((m: ServerMember, kind: Ask): void => {
    const target = { serverId, userId: m.user_id, name: nameOf(m) }
    if (kind === 'nickname') setDialog({ kind, target: { ...target, ...nicknameNames(m, target.name), self: m.user_id === meId } })
    else setDialog({ kind, target })
  })

  return (
    <View style={styles.section}>
      <FlatList
        testID="membros-do-servidor"
        data={shown}
        keyExtractor={(m) => m.user_id}
        keyboardShouldPersistTaps="handled"
        refreshControl={refreshControl}
        contentContainerStyle={styles.content}
        renderItem={({ item }) => <MemberRow member={item} viewer={access} meId={meId} ownerId={ownerId} onAsk={ask} serverId={serverId} roles={roles} assignable={assignable} />}
        ListHeaderComponent={
          <View style={styles.top}>
            <TextInput accessibilityLabel="Buscar membros" placeholder="Buscar membros" placeholderTextColor={colors.textFaint} value={query} onChangeText={setQuery} style={styles.search} />
            <Text style={styles.count}>Membros — {shown.length}</Text>
          </View>
        }
        ListEmptyComponent={loaded ? <Text style={styles.empty}>Ninguém encontrado.</Text> : <ActivityIndicator accessibilityLabel="Carregando" color={colors.textMuted} />}
      />
      <ModerationDialog dialog={dialog} onClose={() => setDialog(null)} />
    </View>
  )
}

const styles = StyleSheet.create({
  section: { flex: 1 },
  content: { padding: spacing.lg },
  top: { gap: spacing.md, paddingBottom: spacing.md },
  search: { minHeight: MIN_TOUCH, paddingHorizontal: spacing.md, borderRadius: radius.md, backgroundColor: colors.bgInput, color: colors.textNormal, fontSize: fontSize.md },
  count: { color: colors.textMuted, fontSize: fontSize.sm, fontWeight: '500' },
  row: { gap: spacing.sm, paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.borderSubtle },
  identity: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  names: { flex: 1, minWidth: 0 },
  nameLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  name: { flexShrink: 1, color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  username: { color: colors.textMuted, fontSize: fontSize.xs },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, paddingLeft: 36 + spacing.md },
  action: { minHeight: MIN_TOUCH, justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: radius.md, backgroundColor: veil(0.08) },
  danger: { backgroundColor: colors.redStrong },
  pressed: { opacity: 0.75 },
  actionText: { color: colors.textNormal, fontSize: fontSize.sm, fontWeight: '500' },
  dangerText: { color: colors.white },
  empty: { color: colors.textFaint, fontSize: fontSize.sm, textAlign: 'center', paddingVertical: spacing.xl }
})
