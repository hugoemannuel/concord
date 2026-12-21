import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import type { Message } from '../api/messages'
import { useAuthorName } from '../hooks/useAuthorName'
import { messagePreview } from '../lib/messagePreview'

interface ReplyReferenceProps {
  message: Message
  /** A original, se está carregada na lista (a prévia mostra o anexo, GIF ou figurinha dela). */
  original?: Message
  onJump: (messageId: string) => void
}

/** "Respondendo a…" acima da mensagem (como no desktop): avatar, @nome e a prévia; tocar leva até a original. */
export function ReplyReference({ message, original, onJump }: ReplyReferenceProps) {
  const reply = message.reply_to
  const name = useAuthorName(reply ? { ...reply, conversation_id: message.conversation_id } : undefined)
  if (!message.reply_to_id) return null
  return (
    <View style={styles.row}>
      <View style={styles.spine} />
      {reply ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Resposta a @${name}. Ir para a mensagem original`}
          onPress={() => onJump(reply.id)}
          style={styles.target}
        >
          <Avatar name={name} uri={reply.author?.avatar_url} size={16} />
          <Text style={styles.author}>@{name}</Text>
          <Text numberOfLines={1} style={styles.preview}>
            {messagePreview(original ?? { content: reply.content }) || 'Anexo'}
          </Text>
        </Pressable>
      ) : (
        <Text style={styles.deleted}>Mensagem original foi excluída</Text>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: spacing.lg + spacing.xs, marginBottom: 2 },
  // A curva que liga a resposta à mensagem, como no desktop.
  spine: { width: 22, height: 10, marginTop: 8, borderLeftWidth: 2, borderTopWidth: 2, borderTopLeftRadius: 6, borderColor: colors.interactiveMuted },
  target: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 24 },
  author: { color: colors.textSecondary, fontSize: fontSize.sm, fontWeight: '600' },
  preview: { flex: 1, color: colors.textMuted, fontSize: fontSize.sm },
  deleted: { color: colors.textFaint, fontSize: fontSize.sm, fontStyle: 'italic' }
})
