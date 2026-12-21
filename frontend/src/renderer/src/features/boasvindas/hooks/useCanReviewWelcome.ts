import { canReview } from '../lib/steps'
import { useBoasVindasStore } from '../store/boasVindasStore'

/** O servidor tem regras ou perguntas que eu posso rever (só do que já foi lido). */
export function useCanReviewWelcome(serverId: string | undefined): boolean {
  return useBoasVindasStore((s) => !!serverId && canReview(s.byServer[serverId]))
}
