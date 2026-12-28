import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { Button } from '../../../shared/ui/Button'
import { voiceCapacity } from '../../servers/lib/voiceCapacity'
import { useServersStore } from '../../servers/store/serversStore'
import { rosterFromCalls, type VoiceRosterMember } from '../lib/voiceRoster'
import { useCallSessionStore } from '../store/callSessionStore'
import { useVoiceChannelsStore } from '../store/voiceChannelsStore'
import { LiveTag } from './LiveTag'

interface VoiceLobbyProps {
  channelId: string
  serverId?: string
  onJoin: () => void
}

function LobbyPerson({ person }: { person: VoiceRosterMember }) {
  return (
    <View accessible accessibilityLabel={person.live ? `${person.display_name}, ao vivo` : person.display_name} style={styles.person}>
      <Avatar name={person.display_name} uri={person.avatar_url} size={44} decorationUrl={person.avatar_decoration_url} />
      <Text style={styles.name} numberOfLines={1}>
        {person.display_name}
      </Text>
      {person.live ? <LiveTag /> : null}
    </View>
  )
}

/** Canal de voz visto de fora, em cima do chat dele: quem está lá e o botão de entrar. Já dentro (ou canal de texto), não aparece. */
export function VoiceLobby({ channelId, serverId = '', onJoin }: VoiceLobbyProps) {
  const channel = useServersStore((s) => s.channelsByServer[serverId]?.find((c) => c.id === channelId))
  const inside = useCallSessionStore((s) => s.phase !== 'idle' && s.channelId === channelId)
  const call = useVoiceChannelsStore((s) => s.channels[channelId])
  if (channel?.type !== 'voice' || inside) return null
  const people = call ? rosterFromCalls({ [channelId]: call })[channelId]! : []
  const { full } = voiceCapacity(people.length, channel.user_limit)
  return (
    <View style={styles.box}>
      {people.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.people}>
          {people.map((p) => (
            <LobbyPerson key={p.id} person={p} />
          ))}
        </ScrollView>
      ) : (
        <Text style={styles.empty}>Ninguém aqui ainda</Text>
      )}
      {/* Cheio ainda tenta: quem acabou de cair volta, e quem barra é o servidor. */}
      <Button title={full ? 'Canal cheio: tentar entrar' : 'Entrar na voz'} variant={full ? 'secondary' : 'primary'} onPress={onJoin} />
    </View>
  )
}

const styles = StyleSheet.create({
  box: { gap: spacing.sm, padding: spacing.md, backgroundColor: colors.bgSurface },
  people: { gap: spacing.md },
  person: { width: 64, alignItems: 'center', gap: spacing.xs },
  name: { maxWidth: '100%', color: colors.textNormal, fontSize: fontSize.xs },
  empty: { color: colors.textMuted, fontSize: fontSize.sm }
})
