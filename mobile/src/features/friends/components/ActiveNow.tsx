import { Ionicons } from '@expo/vector-icons'
import { useEffect, useMemo } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { joinFriendCall } from '../../call/lib/joinFriendCall'
import { useVoiceChannelsStore } from '../../call/store/voiceChannelsStore'
import { StyledName } from '../../profile/components/name/StyledName'
import { useServersStore } from '../../servers/store/serversStore'
import type { Friend } from '../api/friends'
import { inCallCount, joinFriendCallLabel, voiceCardLine } from '../lib/activeVoiceCopy'
import { friendsInVoice, type FriendInVoice, type VoicePerson } from '../lib/friendsInVoice'

/** Quantas fotos cabem na pilha; o resto fica no "N na call". */
const STACK = 5

function VoiceStack({ people }: { people: VoicePerson[] }) {
  return (
    <View style={styles.stack}>
      {people.slice(0, STACK).map((p, i) => (
        <View key={p.id} style={[styles.stacked, i > 0 && styles.overlap]}>
          <Avatar name={p.name} uri={p.avatarUrl} size={20} />
        </View>
      ))}
      <Text style={styles.count}>{inCallCount(people.length)}</Text>
    </View>
  )
}

/** Amigo num canal de voz: o servidor, o canal e quem está na call. O toque entra. */
function ActiveVoiceCard({ item }: { item: FriendInVoice }) {
  const { friend, serverId, channelId, people } = item
  const serverName = useServersStore((s) => s.servers.find((sv) => sv.id === serverId)?.name)
  const channels = useServersStore((s) => s.channelsByServer[serverId])
  const known = channels !== undefined
  // O nome do canal vem da lista do servidor dele, que pode não ter sido aberto ainda.
  useEffect(() => {
    if (!known) void useServersStore.getState().loadChannels(serverId)
  }, [known, serverId])
  const channelName = channels?.find((c) => c.id === channelId)?.name
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={joinFriendCallLabel(friend.display_name, channelName)}
      onPress={() => joinFriendCall({ serverId, channelId, name: channelName ?? 'Canal de voz' })}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.person}>
        <Avatar name={friend.display_name} uri={friend.avatar_url} size={40} decorationUrl={friend.avatar_decoration_url} />
        <View style={styles.texts}>
          <StyledName name={friend.display_name} userId={friend.id} nameStyle={friend.name_style} style={styles.name} />
          <View style={styles.place}>
            <Ionicons name="volume-medium" size={14} color={colors.green} />
            <Text style={styles.line} numberOfLines={1}>
              {voiceCardLine(serverName, channelName)}
            </Text>
          </View>
        </View>
      </View>
      <VoiceStack people={people} />
    </Pressable>
  )
}

/** "Ativo agora" (a coluna da direita do desktop): amigos em canais de voz dos servidores em que também estou. */
export function ActiveNow({ friends }: { friends: Friend[] }) {
  const channels = useVoiceChannelsStore((s) => s.channels)
  const inVoice = useMemo(() => friendsInVoice(friends, channels), [friends, channels])
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.title}>
        Ativo agora
      </Text>
      {inVoice.length === 0 ? (
        <View style={styles.quiet}>
          <Text style={styles.quietTitle}>Por enquanto está tudo quieto…</Text>
          <Text style={styles.quietText}>Quando um amigo entrar numa conversa de voz, ele aparece aqui.</Text>
        </View>
      ) : (
        inVoice.map((item) => <ActiveVoiceCard key={item.friend.id} item={item} />)
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm, padding: spacing.md },
  title: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '700' },
  quiet: { gap: spacing.xs, padding: spacing.lg, borderRadius: radius.lg, backgroundColor: colors.bgSurface },
  quietTitle: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600', textAlign: 'center' },
  quietText: { color: colors.textMuted, fontSize: fontSize.sm, textAlign: 'center' },
  card: { gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.bgSurface },
  pressed: { backgroundColor: colors.bgAccent },
  person: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  texts: { flex: 1, minWidth: 0 },
  name: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '600' },
  place: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  line: { flex: 1, color: colors.textMuted, fontSize: fontSize.xs },
  stack: { flexDirection: 'row', alignItems: 'center' },
  stacked: { borderRadius: 12, borderWidth: 2, borderColor: colors.bgSurface },
  overlap: { marginLeft: -8 },
  count: { marginLeft: spacing.sm, color: colors.textMuted, fontSize: fontSize.xs }
})
