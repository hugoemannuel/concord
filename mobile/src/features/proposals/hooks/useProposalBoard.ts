import { useState } from 'react'
import { showToast } from '../../../shared/store/toastStore'
import type { Proposal, ProposalStatus } from '../api/proposals'
import { pendingTarget, routeMove, runBoardAction, setStatusOrAskTakeover, type PendingMove } from '../lib/boardFlows'
import { needsCloseConfirm } from '../lib/proposals'
import { useProposalStore } from '../store/proposalStore'

// Porte do desktop (features/proposals/hooks/useProposalBoard.ts), com a confirmação de excluir.

export interface ProposalActions {
  onVote: (approve: boolean) => Promise<void>
  onRemoveVote: () => Promise<void>
  onMove: (status: ProposalStatus) => Promise<void>
  /** Pede a confirmação; excluir mesmo é o `confirmDelete`. */
  onDelete: () => void
}

const hasAssignee = (p: Proposal): boolean => Boolean(p.assignee)
const store = () => useProposalStore.getState()

/** Ações dos cards (votar, mover, excluir) e as confirmações que elas pedem. */
export function useProposalBoard(meId: string | null) {
  const proposals = useProposalStore((s) => s.proposals)
  const [busyId, setBusyId] = useState<string | null>(null)
  // Mover um card em votação espera a confirmação do time tech.
  const [pendingMove, setPendingMove] = useState<PendingMove | null>(null)
  // Mover um card que está com outro dev pede confirmação (tira a tarefa dele).
  const [pendingTakeover, setPendingTakeover] = useState<PendingMove | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const run = (id: string, action: () => Promise<void>, fallback: string): Promise<void> =>
    runBoardAction({ setBusyId, fetchProposals: store().fetchProposals, info: (m) => showToast(m), error: (m) => showToast(m, 'error') }, id, action, fallback)

  const move = (id: string, status: ProposalStatus, takeOver = false): Promise<void> => {
    const deps = { setStatus: store().setStatus, fetchProposals: store().fetchProposals, askTakeover: setPendingTakeover }
    return run(id, () => setStatusOrAskTakeover(deps, id, status, takeOver), 'Não foi possível mover a proposta.')
  }

  const actions = (id: string): ProposalActions => ({
    onVote: (approve) => run(id, () => store().vote(id, approve), 'Não foi possível votar.'),
    onRemoveVote: () => run(id, () => store().removeVote(id), 'Não foi possível retirar o voto.'),
    onMove: (status) => routeMove(proposals.find((p) => p.id === id), status, meId, { confirmClose: setPendingMove, confirmTakeover: setPendingTakeover, move }),
    onDelete: () => setDeletingId(id)
  })

  return {
    busyId,
    actions,
    // Se a votação acabou (ou o card sumiu) com a confirmação aberta, não há mais o que confirmar.
    closeConfirm: pendingTarget(proposals, pendingMove, needsCloseConfirm),
    takeoverConfirm: pendingTarget(proposals, pendingTakeover, hasAssignee),
    deleting: proposals.find((p) => p.id === deletingId) ?? null,
    cancel: () => {
      setPendingMove(null)
      setPendingTakeover(null)
      setDeletingId(null)
    },
    confirmMove: ({ id, status }: PendingMove, takeOver = false) => move(id, status, takeOver),
    confirmDelete: (id: string) => run(id, () => store().remove(id), 'Não foi possível excluir a proposta.')
  }
}

export type ProposalBoardState = ReturnType<typeof useProposalBoard>
