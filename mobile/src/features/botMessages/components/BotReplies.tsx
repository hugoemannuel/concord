import { Ionicons } from '@expo/vector-icons'
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native'
import { useShallow } from 'zustand/react/shallow'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { RichMessageText } from '../../chat/components/markdown/RichMessageText'
import { withShownContent } from '../lib/richMessage'
import { useInteractionStore, type EphemeralReply, type PendingInteraction } from '../store/interactionStore'
import { AuthorTag } from './AuthorTag'
import { RichContent } from './RichContent'

function Action({ title, onPress }: { title: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={title} hitSlop={{ top: 14, bottom: 14, left: 6, right: 6 }} onPress={onPress}>
      <Text style={styles.action}>{title}</Text>
    </Pressable>
  )
}

/** Resposta efêmera: a mensagem do bot com o aviso de que só eu vejo. */
function EphemeralMessage({ reply }: { reply: EphemeralReply }) {
  const message = withShownContent(reply.message)
  const name = message.author?.display_name ?? 'Bot'
  return (
    <View style={styles.card}>
      <Avatar name={name} uri={message.author?.avatar_url} size={40} />
      <View style={styles.body}>
        <View style={styles.line}>
          <Text numberOfLines={1} style={styles.name}>
            {name}
          </Text>
          <AuthorTag tag="BOT" />
        </View>
        {message.content ? <RichMessageText message={message} /> : null}
        <RichContent message={message} room={reply.room} interactionId={reply.interactionId} />
        <View style={styles.note}>
          <Ionicons name="eye-outline" size={14} color={colors.textMuted} />
          <Text style={styles.noteText}>Só você pode ver ·</Text>
          <Action title="Dispensar" onPress={() => useInteractionStore.getState().dismissReply(message.id)} />
        </View>
      </View>
    </View>
  )
}

/** Comando que o bot não respondeu: o motivo, tentar de novo ou dispensar. */
function FailedCommand({ item }: { item: PendingInteraction }) {
  const { retry, dismissPending } = useInteractionStore.getState()
  return (
    <View style={styles.status}>
      <Ionicons name="alert-circle" size={16} color={colors.textDanger} />
      <Text accessibilityRole="alert" style={styles.failed}>
        <Text style={styles.command}>{item.label}</Text> {item.error}
      </Text>
      <Action title="Tentar de novo" onPress={() => void retry(item.key)} />
      <Action title="Dispensar" onPress={() => dismissPending(item.key)} />
    </View>
  )
}

function CommandStatus({ item }: { item: PendingInteraction }) {
  if (item.status === 'failed') return <FailedCommand item={item} />
  const doing = item.status === 'deferred' ? 'está pensando…' : 'recebeu o comando…'
  return (
    <View style={styles.status}>
      <ActivityIndicator size="small" color={colors.textMuted} />
      <Text style={styles.waiting}>
        <Text style={styles.command}>{item.label}</Text> {item.bot.display_name} {doing}
      </Text>
    </View>
  )
}

/** Fim da conversa: comandos que esperam o bot e as respostas que só eu vejo (não ficam salvas). */
export function BotReplies({ room }: { room: string }) {
  const waiting = useInteractionStore(useShallow((s) => s.pending.filter((p) => p.room === room && p.kind === 'command')))
  const replies = useInteractionStore(useShallow((s) => s.replies.filter((r) => r.room === room)))
  return (
    <View accessibilityLabel="Respostas de bots" accessibilityLiveRegion="polite">
      {replies.map((reply) => (
        <EphemeralMessage key={reply.message.id} reply={reply} />
      ))}
      {waiting.map((item) => (
        <CommandStatus key={item.key} item={item} />
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', gap: spacing.md, marginHorizontal: spacing.sm, marginVertical: spacing.xs, padding: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: 'rgba(255,255,255,0.03)' },
  body: { flex: 1, minWidth: 0 },
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  name: { flexShrink: 1, color: colors.textStrong, fontSize: fontSize.md, fontWeight: '700' },
  note: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.xs, marginTop: spacing.sm },
  noteText: { color: colors.textMuted, fontSize: fontSize.xs },
  action: { color: colors.textLink, fontSize: fontSize.sm, fontWeight: '500' },
  status: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  waiting: { flexShrink: 1, color: colors.textMuted, fontSize: fontSize.sm },
  failed: { flexShrink: 1, color: colors.textDanger, fontSize: fontSize.sm },
  command: { color: colors.textBrand, fontWeight: '500' }
})
