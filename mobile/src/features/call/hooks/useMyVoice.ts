import { useMemo } from 'react'
import { useAuthStore } from '../../auth/store/authStore'
import { useVoiceControlsStore } from '../../voice/store/voiceControlsStore'
import { NO_VOICE, type VoiceState } from '../lib/callTypes'
import { useCallSessionStore } from '../store/callSessionStore'
import { useParticipantsStore } from '../store/participantsStore'

/** Como os outros me veem na chamada: os meus botões, na hora, mais o que um moderador impôs. */
export function useMyVoice(): VoiceState {
  const meId = useAuthStore((s) => s.user?.id)
  const { serverMuted, serverDeafened } = useParticipantsStore((s) => (meId ? s.voice[meId] : undefined)) ?? NO_VOICE
  const muted = useVoiceControlsStore((s) => s.muted)
  const deafened = useVoiceControlsStore((s) => s.deafened)
  const micDenied = useCallSessionStore((s) => s.micDenied)
  return useMemo(() => ({ muted: muted || micDenied, deafened, serverMuted, serverDeafened }), [muted, micDenied, deafened, serverMuted, serverDeafened])
}
