import { useEffect } from 'react'
import { useAuthStore } from '../../auth/store/authStore'
import { startProposalEvents } from '../lib/proposalEvents'

/** Com a sessão aberta (e a conta já carregada, para o selo saber quais são as minhas): propostas em dia em qualquer tela. */
export function useProposalsLive(): void {
  const ready = useAuthStore((s) => s.status === 'signedIn' && Boolean(s.user?.id))
  useEffect(() => (ready ? startProposalEvents() : undefined), [ready])
}
