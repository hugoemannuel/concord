import { useEffect, useState } from 'react'
import { StyleSheet, Text, TextInput, View } from 'react-native'
import { showToast } from '../../../../shared/store/toastStore'
import { colors, fontSize, MIN_TOUCH, radius, spacing, veil } from '../../../../shared/theme/tokens'
import { Avatar } from '../../../../shared/ui/Avatar'
import { Button } from '../../../../shared/ui/Button'
import { ModalSheet } from '../../../../shared/ui/ModalSheet'
import type { Friend } from '../../../friends/api/friends'
import { useFriendsStore } from '../../../friends/store/friendsStore'
import { searchableName, withFriendNicknames, type Nicknames } from '../../../personalNotes/lib/friendNames'
import { useFriendNicknameStore } from '../../../personalNotes/store/friendNicknameStore'
import { ServerNameLink, TimedInviteBox } from '../../../invitelinks/components/TimedInviteBox'
import { sendServerInvite } from '../../lib/sendServerInvite'
import { useServerMembersStore } from '../../store/serverMembersStore'
import { InviteLinkBox } from './InviteLinkBox'

const errorText = (err: unknown, fallback: string): string => (err instanceof Error && err.message ? err.message : fallback)

/** Os amigos que batem com a busca (nome, @usuário ou o apelido que dei). */
export function filterFriends(friends: Friend[], term: string, nicknames?: Nicknames): Friend[] {
  const t = term.trim().toLowerCase()
  if (!t) return friends
  return friends.filter((f) => searchableName(f, nicknames).toLowerCase().includes(t))
}

function FriendRow({ friend, member, sent, inviting, onInvite }: { friend: Friend; member: boolean; sent: boolean; inviting: boolean; onInvite: () => void }) {
  const status = member ? <Text style={styles.faint}>Já é membro</Text> : sent ? <Text style={styles.sent}>Enviado</Text> : null
  return (
    <View style={styles.row}>
      <Avatar name={friend.display_name || friend.username} uri={friend.avatar_url} size={32} />
      <View style={styles.names}>
        <Text style={styles.name} numberOfLines={1}>
          {friend.display_name || friend.username}
        </Text>
        <Text style={styles.faint} numberOfLines={1}>
          @{friend.username}
        </Text>
      </View>
      {status ?? <Button title={inviting ? 'Convidando…' : 'Convidar'} onPress={onInvite} disabled={inviting} />}
    </View>
  )
}

/** "Convidar amigos para {servidor}": o link de convite e os amigos (o convite vai na DM, onde vira o cartão). */
export function InviteSheet({ serverId, serverName, onClose }: { serverId: string; serverName: string; onClose: () => void }) {
  const friends = useFriendsStore((s) => s.friends)
  const members = useServerMembersStore((s) => s.byServer[serverId])
  const [filter, setFilter] = useState('')
  const [inviting, setInviting] = useState<string | null>(null)
  const [sent, setSent] = useState<ReadonlySet<string>>(() => new Set())
  useEffect(() => {
    if (useFriendsStore.getState().status === 'idle') void useFriendsStore.getState().load()
  }, [])
  const memberIds = new Set((members ?? []).map((m) => m.user_id))
  // Lista de amigos, não de membros: aqui vale o apelido que dei a cada um.
  const nicknames = useFriendNicknameStore((s) => s.nicknames)
  const shown = withFriendNicknames(filterFriends(friends, filter, nicknames), nicknames)

  const invite = async (friend: Friend): Promise<void> => {
    setInviting(friend.id)
    try {
      await sendServerInvite(serverId, friend.id)
      setSent((prev) => new Set(prev).add(friend.id))
      showToast(`Convite enviado para @${friend.username}!`)
    } catch (err) {
      showToast(errorText(err, 'Falha ao convidar amigo.'), 'error')
    } finally {
      setInviting(null)
    }
  }

  return (
    <ModalSheet title={`Convidar amigos para ${serverName}`} onClose={onClose}>
      <View style={styles.body}>
        <InviteLinkBox serverId={serverId} />
        <ServerNameLink serverId={serverId} />
        <TimedInviteBox serverId={serverId} />
        <Text style={styles.muted}>Ou mande o convite na conversa com um amigo.</Text>
        <TextInput accessibilityLabel="Buscar amigo por nome" placeholder="Buscar amigo por nome" placeholderTextColor={colors.textFaint} value={filter} onChangeText={setFilter} style={styles.search} />
        {friends.length === 0 ? (
          <Text style={styles.empty}>Você ainda não tem amigos para convidar. Adicione amigos primeiro na aba &quot;Amigos&quot;.</Text>
        ) : shown.length === 0 ? (
          <Text style={styles.empty}>Nenhum amigo encontrado para &quot;{filter}&quot;.</Text>
        ) : (
          shown.map((f) => <FriendRow key={f.id} friend={f} member={memberIds.has(f.id)} sent={sent.has(f.id)} inviting={inviting === f.id} onInvite={() => void invite(f)} />)
        )}
      </View>
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  body: { gap: spacing.md },
  muted: { color: colors.textMuted, fontSize: fontSize.sm },
  search: { minHeight: MIN_TOUCH, paddingHorizontal: spacing.md, borderRadius: radius.md, backgroundColor: colors.bgInput, color: colors.textNormal, fontSize: fontSize.md },
  empty: { color: colors.textFaint, fontSize: fontSize.xs, fontStyle: 'italic', textAlign: 'center', paddingVertical: spacing.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.sm, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: veil(0.03) },
  names: { flex: 1, minWidth: 0 },
  name: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '500' },
  faint: { color: colors.textFaint, fontSize: fontSize.xs },
  sent: { color: colors.textPositive, fontSize: fontSize.xs }
})
