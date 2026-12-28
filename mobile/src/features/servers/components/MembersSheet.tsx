import { Ionicons } from '@expo/vector-icons'
import { memo, useCallback, useEffect, useMemo, useState } from 'react'
import { ActivityIndicator, Pressable, SectionList, StyleSheet, Text, View } from 'react-native'
import { useShallow } from 'zustand/react/shallow'
import { useStableCallback } from '../../../shared/hooks/useStableCallback'
import { legible } from '../../../shared/theme/legible'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { Nameplate } from '../../../shared/ui/Nameplate'
import { ActivityLine } from '../../activity/components/ActivityLine'
import { useActivities } from '../../activity/hooks/useActivities'
import { Button } from '../../../shared/ui/Button'
import { serverNameStyle } from '../../memberProfiles/lib/serverNameStyle'
import { StyledName } from '../../profile/components/name/StyledName'
import { STATUS_COLOR, STATUS_LABEL } from '../../friends/lib/presenceStatus'
import { usePresenceStore } from '../../friends/store/presenceStore'
import { UserServerTag } from '../../serverprofile/components/ServerTagChip'
import { getServerDetail, type Role, type ServerDetail, type ServerMember } from '../api/members'
import { groupMembers } from '../lib/memberGroups'
import { memberLook } from '../lib/roleLook'
import { ListSheet } from './members/ListSheet'
import { RoleIcon } from './roles/RoleIcon'

interface MembersSheetProps {
  serverId: string
  onClose: () => void
  onOpenProfile: (userId: string) => void
}

const nameOf = (m: ServerMember): string => m.nickname?.trim() || m.display_name || m.username || 'Usuário'

interface MemberRowProps {
  member: ServerMember
  roles: Role[]
  owner: boolean
  onOpen: (userId: string) => void
}

/** Uma pessoa da lista. Lê sozinha o status dela: mudou um, redesenha uma linha. */
const MemberRow = memo(function MemberRow({ member, roles, owner, onOpen }: MemberRowProps) {
  // Os bots o servidor já manda online na presença.
  const status = usePresenceStore((s) => s.statuses[member.user_id] ?? 'offline')
  const look = memberLook(roles, member.role_ids)
  const name = nameOf(member)
  const handle = `@${member.username ?? ''}`
  // A linha é um botão só: o nome do cargo com ícone entra no rótulo dela.
  const label = [name, handle, STATUS_LABEL[status], look.iconRole && `Cargo: ${look.iconRole.name ?? ''}`].filter(Boolean).join(', ')
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => onOpen(member.user_id)} style={({ pressed }) => [styles.row, status === 'offline' && styles.offline, pressed && styles.pressed]}>
      <Nameplate url={member.nameplate_url} fade={colors.bgFloating} />
      <View>
        <Avatar name={name} uri={member.avatar_url} size={36} decorationUrl={member.avatar_decoration_url} />
        <View style={[styles.dot, { backgroundColor: STATUS_COLOR[status] }]} />
      </View>
      <View style={styles.texts}>
        <View style={styles.nameLine}>
          <StyledName name={name} {...serverNameStyle(member)} roleColors={look.color ? [legible(look.color)] : undefined} style={styles.name} />
          <UserServerTag userId={member.is_bot ? undefined : member.user_id} still />
          <RoleIcon role={look.iconRole} />
          {owner ? (
            <View accessibilityLabel="Dono do servidor">
              <Ionicons name="ribbon" size={14} color={colors.yellow} />
            </View>
          ) : null}
          {member.is_bot ? <Text style={styles.bot}>BOT</Text> : null}
        </View>
        <ActivityLine
          userId={member.user_id}
          fallback={
            <Text numberOfLines={1} style={styles.handle}>
              {handle}
            </Text>
          }
        />
      </View>
    </Pressable>
  )
})

const NO_MEMBERS: ServerMember[] = []
const NO_ROLES: Role[] = []

/** Membros do servidor numa folha (o ícone no canto do canal abre), agrupados como no Discord e na web. */
export function MembersSheet({ serverId, onClose, onOpenProfile }: MembersSheetProps) {
  const [detail, setDetail] = useState<ServerDetail | null>(null)
  const [error, setError] = useState(false)
  const loadPresence = usePresenceStore((s) => s.load)

  const load = useCallback(() => {
    setError(false)
    getServerDetail(serverId)
      .then((d) => {
        setDetail(d)
        void loadPresence(d.members.map((m) => m.user_id))
      })
      .catch(() => setError(true))
  }, [serverId, loadPresence])
  useEffect(load, [load])
  const members = detail?.members ?? NO_MEMBERS
  const roles = detail?.roles ?? NO_ROLES
  useActivities(members.map((m) => m.user_id))
  const online = usePresenceStore(useShallow((s) => members.filter((m) => (s.statuses[m.user_id] ?? 'offline') !== 'offline').map((m) => m.user_id)))
  const sections = useMemo(() => {
    const ids = new Set(online)
    return groupMembers({ members, roles, isOnline: (id) => ids.has(id) }).map((g) => ({ key: g.key, title: g.title, data: g.members }))
  }, [members, roles, online])
  const open = useStableCallback(onOpenProfile)

  return (
    <ListSheet title="Membros" onClose={onClose}>
      {error ? (
        <View style={styles.center}>
          <Text accessibilityRole="alert" style={styles.handle}>
            Não foi possível carregar os membros.
          </Text>
          <Button title="Tentar de novo" variant="secondary" onPress={load} />
        </View>
      ) : null}
      {!detail && !error ? <ActivityIndicator accessibilityLabel="Carregando" color={colors.textMuted} style={styles.center} /> : null}
      {detail ? (
        <SectionList
          testID="lista-de-membros"
          sections={sections}
          keyExtractor={(m) => m.user_id}
          stickySectionHeadersEnabled={false}
          contentContainerStyle={styles.content}
          renderItem={({ item }) => <MemberRow member={item} roles={roles} owner={item.user_id === detail.server.owner_id} onOpen={open} />}
          renderSectionHeader={({ section }) => (
            <Text accessibilityRole="header" style={styles.groupTitle}>
              {`${section.title} — ${section.data.length}`}
            </Text>
          )}
        />
      ) : null}
    </ListSheet>
  )
}

const styles = StyleSheet.create({
  center: { gap: spacing.md, alignItems: 'center', paddingVertical: spacing.lg },
  content: { paddingBottom: spacing.lg },
  offline: { opacity: 0.6 },
  groupTitle: { color: colors.textMuted, fontSize: fontSize.sm, fontWeight: '600', marginTop: spacing.md, marginBottom: spacing.xs },
  row: { minHeight: MIN_TOUCH, overflow: 'hidden', flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xs, paddingHorizontal: spacing.xs, borderRadius: radius.md },
  pressed: { backgroundColor: colors.bgAccent },
  dot: { position: 'absolute', right: -2, bottom: -2, width: 14, height: 14, borderRadius: 7, borderWidth: 3, borderColor: colors.bgFloating },
  texts: { flex: 1, minWidth: 0 },
  nameLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  name: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '600', flexShrink: 1 },
  bot: { color: colors.white, fontSize: 10, fontWeight: '700', paddingHorizontal: 4, borderRadius: 4, backgroundColor: colors.brand, overflow: 'hidden' },
  handle: { color: colors.textMuted, fontSize: fontSize.sm }
})
