import { create } from 'zustand'
import type { WsEvent } from '../../../shared/api/ws'
import { sessionGuard } from '../../auth/lib/sessionGuard'
import {
  createProposalComment,
  deleteProposalComment,
  listProposalComments,
  reactToProposalComment,
  unreactProposalComment,
  updateProposalComment,
  type ProposalComment
} from '../api/proposals'

export interface NewComment {
  body: string
  mentions: string[]
  replyToId?: string | null
  attachmentIds?: string[]
}

/** Comentários dos cards já abertos (a tela da proposta carrega ao abrir). */
interface CommentState {
  byProposal: Record<string, ProposalComment[]>
  load: (proposalId: string) => Promise<void>
  add: (proposalId: string, comment: NewComment) => Promise<void>
  /** Põe (`on`) ou tira a reação da pessoa logada no comentário. */
  react: (proposalId: string, commentId: string, emoji: string, on: boolean) => Promise<void>
  edit: (proposalId: string, commentId: string, body: string) => Promise<void>
  remove: (proposalId: string, commentId: string) => Promise<void>
  handleWsEvent: (event: WsEvent) => void
  reset: () => void
}

/** Põe o comentário sem repetir (o mesmo chega pela resposta da API e pelo tempo real). */
function upsert(list: ProposalComment[], comment: ProposalComment): ProposalComment[] {
  return list.some((c) => c.id === comment.id) ? list.map((c) => (c.id === comment.id ? comment : c)) : [...list, comment]
}

const without = (id: string) => (list: ProposalComment[]) => list.filter((c) => c.id !== id)

export const useCommentStore = create<CommentState>()((set, get) => {
  /** Só mexe em quem já abriu os comentários; o resto carrega do servidor ao abrir. */
  const change = (proposalId: string, update: (list: ProposalComment[]) => ProposalComment[]): void => {
    const current = get().byProposal[proposalId]
    if (current) set({ byProposal: { ...get().byProposal, [proposalId]: update(current) } })
  }
  const put = (proposalId: string, comment: ProposalComment): void => change(proposalId, (list) => upsert(list, comment))
  const forget = (proposalId: string): void => {
    const { [proposalId]: _gone, ...rest } = get().byProposal
    set({ byProposal: rest })
  }

  return {
    byProposal: {},
    load: async (proposalId) => {
      const sameSession = sessionGuard()
      const comments = await listProposalComments(proposalId)
      if (sameSession()) set({ byProposal: { ...get().byProposal, [proposalId]: comments } })
    },
    add: async (proposalId, { body, mentions, replyToId = null, attachmentIds = [] }) =>
      put(proposalId, await createProposalComment(proposalId, body, mentions, replyToId, attachmentIds)),
    react: async (proposalId, commentId, emoji, on) =>
      put(proposalId, await (on ? reactToProposalComment : unreactProposalComment)(proposalId, commentId, emoji)),
    edit: async (proposalId, commentId, body) => put(proposalId, await updateProposalComment(proposalId, commentId, body)),
    remove: async (proposalId, commentId) => {
      await deleteProposalComment(proposalId, commentId)
      change(proposalId, without(commentId))
    },
    handleWsEvent: (event) => {
      const payload = event.payload as Partial<ProposalComment> | undefined
      if (!payload?.id) return
      if (event.type === 'proposal:delete') return forget(payload.id)
      if (!payload.proposal_id) return
      if (event.type === 'proposal:comment_delete') change(payload.proposal_id, without(payload.id))
      else if (event.type.startsWith('proposal:comment_')) put(payload.proposal_id, payload as ProposalComment)
    },
    reset: () => set({ byProposal: {} })
  }
})
