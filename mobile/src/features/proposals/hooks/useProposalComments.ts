import { useCallback, useEffect, useRef, useState } from 'react'
import { useCommentStore } from '../store/commentStore'
import { useMentionStore } from '../store/mentionStore'
import { hasMentionFor } from '../lib/boardFlows'
import type { ProposalComment } from '../api/proposals'

const NONE: ProposalComment[] = []
/** Quanto tempo o comentário fica destacado depois de "ir até a resposta". */
const HIGHLIGHT_MS = 1800

/** Quem abre a proposta vê as marcações dela, inclusive as que chegam com ela aberta. */
function useMentionsSeen(proposalId: string): void {
  const here = useMentionStore((s) => hasMentionFor(s.pending, proposalId))
  useEffect(() => {
    if (here) void useMentionStore.getState().markSeen(proposalId)
  }, [here, proposalId])
  useEffect(() => {
    useMentionStore.getState().view(proposalId)
    return () => useMentionStore.getState().view(null)
  }, [proposalId])
}

/** A conversa da proposta aberta: carrega ao abrir e segue ao vivo. */
export function useProposalComments(proposalId: string) {
  const comments = useCommentStore((s) => s.byProposal[proposalId])
  const [failed, setFailed] = useState(false)
  const [replyToId, setReplyToId] = useState<string | null>(null)
  const [highlightId, setHighlightId] = useState<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useMentionsSeen(proposalId)

  const load = useCallback(async (): Promise<void> => {
    setFailed(false)
    await useCommentStore
      .getState()
      .load(proposalId)
      .catch(() => setFailed(true))
  }, [proposalId])

  useEffect(() => {
    void load()
  }, [load])
  useEffect(() => () => clearTimeout(timer.current), [])

  const highlight = useCallback((id: string) => {
    setHighlightId(id)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setHighlightId(null), HIGHLIGHT_MS)
  }, [])

  return {
    comments: comments ?? NONE,
    loaded: comments !== undefined,
    failed,
    load,
    // Se o comentário respondido sumiu (apagado por alguém), a resposta é cancelada.
    replyingTo: comments?.find((c) => c.id === replyToId) ?? null,
    replyTo: setReplyToId,
    highlightId,
    highlight
  }
}

export type ProposalConversation = ReturnType<typeof useProposalComments>
