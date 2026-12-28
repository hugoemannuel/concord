import { useState } from 'react'
import { copyText } from '../../../shared/lib/copyText'
import { errorMessage } from '../../../shared/lib/errorMessage'
import { showToast } from '../../../shared/store/toastStore'
import type { MessageMenuAction } from '../../chat/lib/messageMenu'
import type { ProposalComment } from '../api/proposals'
import { reactError } from '../lib/commentFlows'
import { hasReacted } from '../lib/proposals'
import { useCommentStore } from '../store/commentStore'

type Sheet = { kind: 'menu' | 'picker' | 'edit' | 'delete'; comment: ProposalComment } | null

/** O que se faz com um comentário (reagir, responder, copiar, editar, apagar) e qual folha está aberta. */
export function useCommentActions(proposalId: string, meId: string | null, onReply: (commentId: string) => void) {
  const [sheet, setSheet] = useState<Sheet>(null)

  const react = async (comment: ProposalComment, emoji: string): Promise<void> => {
    try {
      await useCommentStore.getState().react(proposalId, comment.id, emoji, !hasReacted(comment, meId, emoji))
    } catch (err) {
      showToast(reactError(err), 'error')
    }
  }

  const run = (comment: ProposalComment, action: MessageMenuAction): void => {
    if (action === 'react') setSheet({ kind: 'picker', comment })
    else if (action === 'reply') onReply(comment.id)
    else if (action === 'copy') void copyText(comment.body, 'Texto copiado.')
    else if (action === 'edit' || action === 'delete') setSheet({ kind: action, comment })
  }

  const remove = async (comment: ProposalComment): Promise<void> => {
    try {
      await useCommentStore.getState().remove(proposalId, comment.id)
    } catch (err) {
      showToast(errorMessage(err, 'Não foi possível apagar o comentário.'), 'error')
    }
  }

  return {
    sheet,
    openMenu: (comment: ProposalComment) => setSheet({ kind: 'menu', comment }),
    openPicker: (comment: ProposalComment) => setSheet({ kind: 'picker', comment }),
    close: () => setSheet(null),
    react,
    run,
    remove,
    save: (comment: ProposalComment, body: string) => useCommentStore.getState().edit(proposalId, comment.id, body)
  }
}

export type CommentActions = ReturnType<typeof useCommentActions>
