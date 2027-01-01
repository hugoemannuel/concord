import type { Proposal } from '../api/proposals'

interface ProposalDraft {
  title: string
  description: string
  /** As imagens, na ordem (a já salva usa o id dela). */
  images: string[]
}

/** Algo mudou no formulário (em relação à proposta salva ou, na nova, ao vazio)? Sair perderia isso. */
export function formChanged(saved: Pick<Proposal, 'title' | 'description' | 'images'> | undefined, draft: ProposalDraft): boolean {
  const images = (saved?.images ?? []).map((i) => i.id)
  return draft.title !== (saved?.title ?? '') || draft.description !== (saved?.description ?? '') || draft.images.join() !== images.join()
}
