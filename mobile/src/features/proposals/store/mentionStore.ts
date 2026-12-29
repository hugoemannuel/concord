import { create } from 'zustand'
import type { WsEvent } from '../../../shared/api/ws'
import { showToast } from '../../../shared/store/toastStore'
import { sessionGuard } from '../../auth/lib/sessionGuard'
import { listProposalMentions, markProposalMentionsSeen, type PendingProposalMention } from '../api/proposals'

/** Marcações em comentários de propostas ainda não vistas (contam no selo do diamante). */
interface MentionState {
  pending: PendingProposalMention[]
  /** A proposta aberta na tela: as marcações dela já nascem vistas. */
  viewing: string | null
  view: (proposalId: string | null) => void
  fetch: () => Promise<void>
  /** Marca como vistas as de uma proposta; sem id, todas. */
  markSeen: (proposalId?: string) => Promise<void>
  handleWsEvent: (event: WsEvent) => void
  reset: () => void
}

/** Ao abrir o app: um aviso só para tudo que ficou pendente. */
function pendingText(mentions: PendingProposalMention[]): string {
  if (mentions.length > 1) return `Você foi marcado em ${mentions.length} comentários de propostas`
  return `${mentions[0].author_name} te marcou na proposta "${mentions[0].proposal_title}"`
}

export const useMentionStore = create<MentionState>()((set, get) => {
  const drop = (match: (m: PendingProposalMention) => boolean): void => set({ pending: get().pending.filter((m) => !match(m)) })
  return {
    pending: [],
    viewing: null,
    view: (viewing) => set({ viewing }),
    fetch: async () => {
      const sameSession = sessionGuard()
      try {
        const mentions = await listProposalMentions()
        if (!sameSession()) return
        const first = get().pending.length === 0 && mentions.length > 0
        set({ pending: mentions })
        if (first) showToast(pendingText(mentions))
      } catch {
        // sem rede: o selo se acerta na próxima leitura
      }
    },
    markSeen: async (proposalId) => {
      const before = get().pending
      const rest = proposalId ? before.filter((m) => m.proposal_id !== proposalId) : []
      if (rest.length === before.length) return
      set({ pending: rest })
      await markProposalMentionsSeen(proposalId).catch(() => get().fetch())
    },
    handleWsEvent: (event) => {
      if (event.type === 'proposal:mention') {
        const mention = event.payload as PendingProposalMention | undefined
        if (!mention?.comment_id || get().pending.some((m) => m.comment_id === mention.comment_id)) return
        return set({ pending: [mention, ...get().pending] })
      }
      const id = (event.payload as { id?: string } | undefined)?.id
      if (event.type === 'proposal:delete') drop((m) => m.proposal_id === id)
      if (event.type === 'proposal:comment_delete') drop((m) => m.comment_id === id)
    },
    reset: () => set({ pending: [], viewing: null })
  }
})
