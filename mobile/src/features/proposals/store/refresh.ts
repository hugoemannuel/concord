import { useArchivedProposalStore } from './archivedProposalStore'
import { useProposalStore } from './proposalStore'

// Os stores guardam a falha para a tela; quem puxou para atualizar precisa saber que não deu (usePullToRefresh).

/** Relê o quadro; rejeita se não veio. */
export async function refreshBoard(): Promise<void> {
  await useProposalStore.getState().fetchProposals()
  if (useProposalStore.getState().failed) throw new Error('quadro')
}

/** Relê as arquivadas com a busca atual; rejeita se não vieram. */
export async function refreshArchived(): Promise<void> {
  const { fetch, text } = useArchivedProposalStore.getState()
  await fetch(text)
  if (useArchivedProposalStore.getState().error) throw new Error('arquivadas')
}
