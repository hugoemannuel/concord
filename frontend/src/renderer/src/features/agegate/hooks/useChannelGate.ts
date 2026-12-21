import { useEffect } from 'react'
import { useAuthStore } from '../../auth/store/authStore'
import { useAgeGateStore } from '../store/ageGateStore'
import { gateView, type GateView } from '../lib/ageGate'

/**
 * O que cobre o canal aberto (ver gateView). Todo canal 18+ que abre confere
 * de novo com o servidor: a confirmação pode ter sido desfeita em outro aparelho.
 */
export function useChannelGate(
  channel: { id: string; age_restricted?: boolean } | undefined
): GateView {
  const userId = useAuthStore((s) => s.user?.id ?? null)
  const state = useAgeGateStore((s) => (s.ownerId === userId ? s.state : null))
  const failed = useAgeGateStore((s) => s.failed)
  const restrictedId = channel?.age_restricted ? channel.id : null

  useEffect(() => {
    if (restrictedId) void useAgeGateStore.getState().load()
  }, [restrictedId, userId])

  return gateView(restrictedId !== null, state, failed)
}
