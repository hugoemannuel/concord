import { onRealtimeReconnect } from '../../../shared/api/realtime'
import { onWsEvent, type WsEvent } from '../../../shared/api/ws'
import { presentInApp } from '../../notifications/lib/expoPush'
import type { PendingProposalMention } from '../api/proposals'
import { useArchivedProposalStore } from '../store/archivedProposalStore'
import { useCommentStore } from '../store/commentStore'
import { useMentionStore } from '../store/mentionStore'
import { useProposalStore } from '../store/proposalStore'

const MAX_BODY = 140

/** Marcaram você num comentário: a notificação abre a proposta (a que já está na tela não avisa). */
function warnMention(mention: PendingProposalMention | undefined): void {
  if (!mention?.proposal_id || useMentionStore.getState().viewing === mention.proposal_id) return
  void presentInApp({
    title: `${mention.author_name} te marcou em "${mention.proposal_title}"`,
    body: mention.snippet.slice(0, MAX_BODY),
    data: { type: 'proposal_mention', proposal_id: mention.proposal_id, in_app: true }
  }).catch(() => {})
}

function handle(event: WsEvent): void {
  if (!event.type.startsWith('proposal:')) return
  if (event.type === 'proposal:archive' || event.type === 'proposal:unarchive') return useArchivedProposalStore.getState().handleWsEvent(event)
  if (event.type === 'proposal:mention') warnMention(event.payload as PendingProposalMention | undefined)
  useProposalStore.getState().handleWsEvent(event)
  useCommentStore.getState().handleWsEvent(event)
  useMentionStore.getState().handleWsEvent(event)
}

function load(): void {
  void useProposalStore.getState().fetchProposals()
  void useMentionStore.getState().fetch()
}

/** Com a sessão aberta: o quadro, os comentários e o selo do diamante seguem em dia em qualquer tela. */
export function startProposalEvents(): () => void {
  load()
  const offEvents = onWsEvent(handle)
  // O que mudou com a conexão caída não chega depois: relê.
  const offReconnect = onRealtimeReconnect(load)
  return () => {
    offEvents()
    offReconnect()
  }
}
