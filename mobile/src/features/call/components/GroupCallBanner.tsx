import { Ionicons } from '@expo/vector-icons'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { useConversationsStore } from '../../chat/store/conversationsStore'
import { friendName } from '../../personalNotes/lib/friendNames'
import { useFriendNicknameStore } from '../../personalNotes/store/friendNicknameStore'
import { useGroupCall, useInGroupCall } from '../hooks/useGroupCalls'
import { peopleCount } from '../lib/groupCalls'

interface GroupCallBannerProps {
  conversationId: string
  onJoin: (callId: string) => void
  /** Já estou nela: volta para a tela da chamada. */
  onOpen: () => void
}

/** Aviso na conversa do grupo de que há uma chamada em andamento: quantos, quem está e o Entrar. */
export function GroupCallBanner({ conversationId, onJoin, onOpen }: GroupCallBannerProps) {
  const call = useGroupCall(conversationId)
  const inCall = useInGroupCall(conversationId)
  const members = useConversationsStore((s) => s.conversations.find((c) => c.id === conversationId)?.members)
  const nicknames = useFriendNicknameStore((s) => s.nicknames)
  if (!call) return null
  const inside = (members ?? []).filter((m) => call.participants.includes(m.id))
  return (
    <View style={styles.bar}>
      <Ionicons name="call" size={20} color={colors.textPositive} />
      <View style={styles.texts}>
        <Text style={styles.title}>{`Chamada em andamento · ${peopleCount(call.participants.length)}`}</Text>
        <Text style={styles.names} numberOfLines={1}>
          {inside.map((m) => friendName(m, nicknames)).join(', ')}
        </Text>
      </View>
      <Button title={inCall ? 'Abrir' : 'Entrar'} onPress={inCall ? onOpen : () => onJoin(call.callId)} />
    </View>
  )
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, backgroundColor: colors.bgSurface },
  texts: { flex: 1 },
  title: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  names: { color: colors.textMuted, fontSize: fontSize.xs }
})
