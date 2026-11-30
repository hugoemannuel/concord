import type { NameVoteView } from '../api/nameVote'

interface GateInput {
  logged: boolean
  view: NameVoteView | null
  /** Já fechou o modal desta votação neste aparelho. */
  dismissed: boolean
  /** Aberto pelo card das Novidades. */
  forced: boolean
}

/** O modal abre sozinho uma vez por votação aberta; pelo card, sempre. */
export function gateOpen({ logged, view, dismissed, forced }: GateInput): boolean {
  if (!logged || !view) return false
  return forced || (!view.closed && !dismissed)
}
