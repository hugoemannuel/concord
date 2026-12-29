import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { IconButton } from '../../../shared/ui/IconButton'
import { MessageAttachments } from '../../chat/components/MessageAttachments'
import { ReactionChips } from '../../chat/components/ReactionChips'
import { RichMessageText } from '../../chat/components/markdown/RichMessageText'
import type { ProposalComment, ProposalCommentReply } from '../api/proposals'
import { commentPreview } from '../lib/proposals'

const formatTime = (iso: string): string => new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

interface CommentRowProps {
  comment: ProposalComment
  meId: string | null
  highlighted: boolean
  onMenu: () => void
  onReact: (emoji: string) => void
  onAddReaction: () => void
  onJump: (commentId: string) => void
}

/** Um comentário da proposta: resposta citada, autor, texto, anexos e reações. Segurar (ou tocar no "…") abre as opções. */
export function CommentRow({ comment, meId, highlighted, onMenu, onReact, onAddReaction, onJump }: CommentRowProps) {
  return (
    // accessible={false}: o leitor de tela entra nos itens de dentro; as opções estão no "…".
    <Pressable accessible={false} onLongPress={onMenu} style={[styles.row, highlighted && styles.highlighted]}>
      {comment.reply_to_id || comment.reply_to ? <Reply original={comment.reply_to} onJump={onJump} /> : null}
      <View style={styles.main}>
        <Avatar name={comment.author_name} uri={comment.author_avatar_url} size={32} />
        <View style={styles.body}>
          <View style={styles.meta}>
            <Text style={styles.author}>{comment.author_name}</Text>
            <Text style={styles.faint}>{formatTime(comment.created_at)}</Text>
            {comment.edited_at ? <Text style={styles.faint}>(editado)</Text> : null}
          </View>
          {comment.body ? <RichMessageText message={{ content: comment.body }} /> : null}
          {comment.attachments.length > 0 ? <MessageAttachments attachments={comment.attachments} /> : null}
          <ReactionChips reactions={comment.reactions} meId={meId ?? undefined} canReact onToggle={onReact} onAdd={onAddReaction} />
        </View>
        <IconButton icon="ellipsis-horizontal" label={`Ações do comentário de ${comment.author_name}`} onPress={onMenu} />
      </View>
    </Pressable>
  )
}

/** A resposta citada em cima do comentário; tocar leva até ela. */
function Reply({ original, onJump }: { original?: ProposalCommentReply | null; onJump: (commentId: string) => void }) {
  if (!original) return <Text style={styles.deleted}>Mensagem original foi excluída</Text>
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Resposta a @${original.author_name}. Ir para a mensagem original`} onPress={() => onJump(original.id)} style={styles.reply}>
      <Text style={styles.replyAuthor}>@{original.author_name}</Text>
      <Text numberOfLines={1} style={styles.replyText}>
        {commentPreview(original) || 'Anexo'}
      </Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  row: { gap: spacing.xs, paddingVertical: spacing.sm, paddingLeft: spacing.lg, paddingRight: spacing.xs, borderRadius: radius.md },
  highlighted: { backgroundColor: 'rgba(88,101,242,0.2)' },
  main: { flexDirection: 'row', gap: spacing.md },
  body: { flex: 1, minWidth: 0, gap: 2 },
  meta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: spacing.sm },
  author: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  faint: { color: colors.textFaint, fontSize: fontSize.xs },
  reply: { minHeight: 32, flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 32 + spacing.md },
  replyAuthor: { color: colors.textSecondary, fontSize: fontSize.sm, fontWeight: '600' },
  replyText: { flex: 1, color: colors.textMuted, fontSize: fontSize.sm },
  deleted: { paddingLeft: 32 + spacing.md, color: colors.textFaint, fontSize: fontSize.sm, fontStyle: 'italic' }
})
