import { useArchivedProposalStore } from './archivedProposalStore'
import { useCommentStore } from './commentStore'
import { useMentionStore } from './mentionStore'
import { useProposalStore } from './proposalStore'

/** Ao sair da conta: quadro, conversas, marcações e arquivadas (o voto e o que já vi são da conta). */
export function resetProposals(): void {
  useProposalStore.getState().reset()
  useCommentStore.getState().reset()
  useMentionStore.getState().reset()
  useArchivedProposalStore.getState().reset()
}
