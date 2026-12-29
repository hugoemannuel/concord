import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { showToast } from '../../../shared/store/toastStore'
import { spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { ConfirmSheet } from '../../../shared/ui/ConfirmSheet'
import { Input } from '../../../shared/ui/Input'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import { EmojiPickerSheet } from '../../chat/components/EmojiPickerSheet'
import { MessageActionsSheet } from '../../chat/components/MessageActionsSheet'
import { QUICK_REACTIONS } from '../../chat/lib/messageMenu'
import type { ProposalComment } from '../api/proposals'
import type { CommentActions } from '../hooks/useCommentActions'
import { commentSaveDisabled } from '../lib/commentComposer'
import { commentEdit, runCommentEdit } from '../lib/commentFlows'
import { commentMenuGroups } from '../lib/commentMenu'
import { hasReacted, MAX_COMMENT } from '../lib/proposals'

interface CommentSheetsProps {
  actions: CommentActions
  meId: string | null
  isTech: boolean
}

/** As folhas de um comentário: as opções, o seletor de emoji, a edição e a confirmação de apagar. */
export function CommentSheets({ actions, meId, isTech }: CommentSheetsProps) {
  if (!actions.sheet) return null
  const { kind, comment } = actions.sheet
  if (kind === 'menu') {
    return (
      <MessageActionsSheet
        groups={commentMenuGroups(comment, meId, isTech)}
        quickReactions={QUICK_REACTIONS}
        myReactions={QUICK_REACTIONS.filter((emoji) => hasReacted(comment, meId, emoji))}
        onReact={(emoji) => void actions.react(comment, emoji)}
        onAction={(action) => actions.run(comment, action)}
        onClose={actions.close}
      />
    )
  }
  if (kind === 'picker') return <EmojiPickerSheet title="Adicionar reação" customs={false} onSelect={(emoji) => void actions.react(comment, emoji)} onClose={actions.close} />
  if (kind === 'edit') return <CommentEditSheet comment={comment} onSave={(body) => actions.save(comment, body)} onClose={actions.close} />
  return (
    <ConfirmSheet title="Excluir comentário" confirmLabel="Excluir" onConfirm={() => actions.remove(comment)} onClose={actions.close}>
      Tem certeza que quer excluir este comentário? Isso não pode ser desfeito.
    </ConfirmSheet>
  )
}

/** Campo para editar um comentário (só quem tem anexo pode ficar sem texto). */
function CommentEditSheet({ comment, onSave, onClose }: { comment: ProposalComment; onSave: (body: string) => Promise<unknown>; onClose: () => void }) {
  const [draft, setDraft] = useState(comment.body)
  const [busy, setBusy] = useState(false)
  const hasAttachments = comment.attachments.length > 0
  const save = () => runCommentEdit(commentEdit(draft, comment.body, hasAttachments, busy), { save: onSave, done: onClose, setBusy, error: (m) => showToast(m, 'error') })
  return (
    <ModalSheet title="Editar comentário" onClose={busy ? undefined : onClose}>
      <Input label="Editar comentário" value={draft} maxLength={MAX_COMMENT} multiline autoFocus textAlignVertical="top" style={styles.field} onChangeText={setDraft} />
      <View style={styles.actions}>
        <Button title="Cancelar" variant="secondary" disabled={busy} onPress={onClose} />
        <Button title="Salvar" disabled={commentSaveDisabled(draft, hasAttachments, busy)} loading={busy} onPress={() => void save()} />
      </View>
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  field: { minHeight: 96, paddingVertical: spacing.sm },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm }
})
