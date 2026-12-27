import { useAuthStore } from '../../auth/store/authStore'
import { useCallStore } from '../../call/store/callStore'
import { hasOtherListener, resolveXpPauseReason, type XpPauseReason } from '../lib/xpPause'
import { useXpStatusStore } from '../store/xpStatusStore'

/** Motivo pelo qual meu XP de voz está pausado agora (null = ganhando XP). */
export function useMyXpPauseReason(): XpPauseReason | null {
  const meId = useAuthStore((s) => s.user?.id)
  const callId = useCallStore((s) => s.callId)
  const active = useCallStore((s) => s.status === 'active')
  const muted = useCallStore((s) => s.muted)
  const deafened = useCallStore((s) => s.deafened)
  const hasListener = useCallStore((s) => hasOtherListener(s.participants, s.voiceStates, meId))
  const serverReason = useXpStatusStore((s) => (callId ? s.pausedByCall[callId] : undefined) ?? null)

  return resolveXpPauseReason({ active, muted, deafened, hasListener, serverReason })
}
