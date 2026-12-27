import { useAuthStore } from '../../auth/store/authStore'
import { useCallSessionStore } from '../../call/store/callSessionStore'
import { useParticipantsStore } from '../../call/store/participantsStore'
import { useVoiceControlsStore } from '../../voice/store/voiceControlsStore'
import { hasOtherListener, resolveXpPauseReason, type XpPauseReason } from '../lib/xpPause'
import { useXpStatusStore } from '../store/xpStatusStore'

/** Motivo pelo qual meu XP de voz está pausado agora (null = ganhando XP). */
export function useMyXpPauseReason(): XpPauseReason | null {
  const meId = useAuthStore((s) => s.user?.id)
  const callId = useCallSessionStore((s) => s.callId)
  const active = useCallSessionStore((s) => s.phase === 'active')
  const muted = useVoiceControlsStore((s) => s.muted)
  const deafened = useVoiceControlsStore((s) => s.deafened)
  const hasListener = useParticipantsStore((s) => hasOtherListener(s.people, s.voice, meId))
  const serverReason = useXpStatusStore((s) => (callId ? s.pausedByCall[callId] : undefined) ?? null)

  return resolveXpPauseReason({ active, muted, deafened, hasListener, serverReason })
}
