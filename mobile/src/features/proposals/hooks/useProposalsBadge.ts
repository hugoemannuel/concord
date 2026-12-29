import { useAuthStore } from '../../auth/store/authStore'
import { badgeCount } from '../lib/proposals'
import { useMentionStore } from '../store/mentionStore'
import { useProposalStore } from '../store/proposalStore'

/** Número do selo do diamante: propostas novas em votação mais marcações ainda não vistas. */
export function useProposalsBadge(): number {
  const meId = useAuthStore((s) => s.user?.id ?? null)
  const proposals = useProposalStore((s) => s.proposals)
  const lastSeenAt = useProposalStore((s) => s.lastSeenAt)
  const mentions = useMentionStore((s) => s.pending)
  return badgeCount(proposals, mentions, lastSeenAt, meId)
}
