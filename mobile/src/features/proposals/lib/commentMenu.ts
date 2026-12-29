import type { MessageMenuItem } from '../../chat/lib/messageMenu'
import type { ProposalComment } from '../api/proposals'
import { canDeleteComment, canEditComment } from './proposals'

/** Opções de um comentário na folha do chat: reagir, responder, copiar, editar e apagar, só o que a pessoa pode. */
export function commentMenuGroups(comment: Pick<ProposalComment, 'author_id' | 'body'>, meId: string | null, isTech: boolean): MessageMenuItem[][] {
  const main: MessageMenuItem[] = [
    { action: 'react', label: 'Adicionar reação' },
    { action: 'reply', label: 'Responder' }
  ]
  if (comment.body) main.push({ action: 'copy', label: 'Copiar texto' })
  if (canEditComment(comment, meId)) main.push({ action: 'edit', label: 'Editar' })
  if (!canDeleteComment(comment, meId, isTech)) return [main]
  const label = comment.author_id === meId ? 'Excluir comentário' : 'Excluir comentário (time tech)'
  return [main, [{ action: 'delete', label, danger: true }]]
}
