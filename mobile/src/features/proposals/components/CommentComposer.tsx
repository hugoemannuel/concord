import { useEffect, useRef, useState } from 'react'
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputInstance } from 'react-native'
import { useNetworkStore } from '../../../shared/store/networkStore'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { IconButton } from '../../../shared/ui/IconButton'
import { useUnsavedMark } from '../../../shared/ui/UnsavedGuard'
import { AttachMenu } from '../../chat/components/AttachMenu'
import { ComposerAttachments } from '../../chat/components/ComposerAttachments'
import { ComposerContextBar } from '../../chat/components/ComposerContextBar'
import { MentionSuggestions } from '../../chat/components/MentionSuggestions'
import { VoiceRecordSlot } from '../../chat/components/VoiceRecordSlot'
import type { MentionSuggestion } from '../../chat/lib/mentions'
import type { ProposalComment } from '../api/proposals'
import { useCommentComposer } from '../hooks/useCommentComposer'
import { commentButtonLabel, commentPlaceholder } from '../lib/commentComposer'
import { commentPreview, MAX_COMMENT } from '../lib/proposals'

/** A contagem só aparece perto do limite: antes disso, ocupa espaço à toa no celular. */
const COUNTER_FROM = MAX_COMMENT * 0.8

interface CommentComposerProps {
  proposalId: string
  replyingTo: ProposalComment | null
  onCancelReply: () => void
  /** Comentou: a lista desce até o fim. */
  onSent: () => void
}

/** Caixa de comentário com "@", resposta, anexos e áudio, como o campo do chat. */
export function CommentComposer({ proposalId, replyingTo, onCancelReply, onSent }: CommentComposerProps) {
  const online = useNetworkStore((s) => s.online)
  const input = useRef<TextInputInstance>(null)
  const [attaching, setAttaching] = useState(false)
  const composer = useCommentComposer(proposalId, replyingTo, () => {
    onCancelReply()
    onSent()
  })
  const { text, attachments, sending, uploading, empty } = composer
  useUnsavedMark(!empty)

  // Escolher "Responder" já abre o teclado.
  const replyId = replyingTo?.id
  useEffect(() => {
    if (replyId) input.current?.focus()
  }, [replyId])

  const pickMention = (item: MentionSuggestion): void => {
    const caret = composer.pick(item)
    if (caret !== null) requestAnimationFrame(() => input.current?.setSelection?.(caret, caret))
  }

  return (
    <View style={styles.container}>
      {attachments.errors.map((e) => (
        <Text key={e} accessibilityRole="alert" style={styles.error}>
          {e}
        </Text>
      ))}
      <MentionSuggestions items={composer.suggestions} onPick={pickMention} />
      {replyingTo ? <ComposerContextBar context={{ kind: 'reply', messageId: replyingTo.id, authorName: replyingTo.author_name, preview: commentPreview(replyingTo) }} onCancel={onCancelReply} /> : null}
      <ComposerAttachments drafts={attachments.drafts} onRemove={attachments.remove} onRetry={attachments.retry} onReplace={attachments.replace} />
      <View style={styles.row}>
        <IconButton icon="add-circle-outline" label="Anexar arquivo" onPress={() => setAttaching(true)} />
        <VoiceRecordSlot showMic={empty} disabled={!online || sending} onRecorded={composer.sendVoice}>
          <TextInput
            ref={input}
            accessibilityLabel="Escrever comentário"
            placeholder={commentPlaceholder(replyingTo)}
            placeholderTextColor={colors.textFaint}
            value={text}
            maxLength={MAX_COMMENT}
            multiline
            onChangeText={composer.change}
            onSelectionChange={(e) => composer.select(e.nativeEvent.selection.end)}
            style={styles.input}
          />
        </VoiceRecordSlot>
        {empty ? null : <SendButton label={commentButtonLabel(uploading, sending)} disabled={!online || !composer.canSend} onPress={() => void composer.send()} />}
      </View>
      {text.length >= COUNTER_FROM ? (
        <Text style={styles.counter}>
          {text.length}/{MAX_COMMENT}
        </Text>
      ) : null}
      {attaching ? <AttachMenu onPicked={attachments.addFiles} onClose={() => setAttaching(false)} /> : null}
    </View>
  )
}

function SendButton({ label, disabled, onPress }: { label: string; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={[styles.send, disabled && styles.sendOff]}>
      <Text style={styles.sendText}>{label}</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  container: { padding: spacing.sm, gap: spacing.xs, borderTopWidth: 1, borderTopColor: colors.borderSubtle, backgroundColor: colors.bgPrimary },
  error: { color: colors.textDanger, fontSize: fontSize.sm, paddingHorizontal: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  input: { flex: 1, maxHeight: 120, minHeight: MIN_TOUCH, borderRadius: radius.lg, backgroundColor: colors.bgInput, color: colors.textNormal, fontSize: fontSize.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  send: { minHeight: MIN_TOUCH, borderRadius: radius.lg, backgroundColor: colors.brand, paddingHorizontal: spacing.lg, alignItems: 'center', justifyContent: 'center' },
  sendOff: { opacity: 0.4 },
  sendText: { color: colors.white, fontWeight: '700', fontSize: fontSize.md },
  counter: { alignSelf: 'flex-end', paddingHorizontal: spacing.sm, color: colors.textFaint, fontSize: fontSize.xs }
})
