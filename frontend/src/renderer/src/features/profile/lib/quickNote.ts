import { noteMusicTarget } from '../../noteMusic/lib/target'
import { useNoteMusicEditor } from '../../noteMusic/store/noteMusicEditorStore'
import type { CardNoteQuickProps } from '../components/card/CardNote'
import { resetMyServerNote, saveMyNote } from '../store/meActions'
import { noteScopeFromCard, type NoteScopeCard } from './noteEditor'

/** Editar a nota (texto e música) direto no meu cartão; no dos outros, nada. */
export function quickNoteFor(
  isMe: boolean,
  card: NoteScopeCard,
  savedText: string | undefined,
  closeCard: () => void
): CardNoteQuickProps | undefined {
  if (!isMe) return undefined
  const scope = noteScopeFromCard(card)
  return {
    scope,
    onSave: (text) => saveMyNote(text, scope),
    onResetToGlobal: scope.kind === 'server' ? () => resetMyServerNote(scope.serverId) : undefined,
    music: {
      // Clicar na janela da música já fecharia o cartão: ele sai antes.
      onPick: (draft) => {
        closeCard()
        useNoteMusicEditor.getState().open(noteMusicTarget(scope, draft, savedText ?? ''))
      },
      onRemove: () => noteMusicTarget(scope, savedText ?? '', savedText ?? '').remove()
    }
  }
}
