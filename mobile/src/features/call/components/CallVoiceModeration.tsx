import { useAuthStore } from '../../auth/store/authStore'
import { useVoiceModerationOf } from '../hooks/useVoiceModeration'
import { useCallSessionStore } from '../store/callSessionStore'
import { useParticipantsStore, voiceOf } from '../store/participantsStore'
import { VoiceModerationSection } from './VoiceModerationSection'

interface CallVoiceModerationProps {
  serverId: string
  userId: string
  name: string
  onDone: () => void
}

/** A moderação de voz na folha de alguém da call do servidor em que estou (o estado vem da própria call). */
export function CallVoiceModeration({ serverId, userId, name, onDone }: CallVoiceModerationProps) {
  const callId = useCallSessionStore((s) => s.callId)
  const channelId = useCallSessionStore((s) => s.channelId)
  const voice = useParticipantsStore((s) => voiceOf(s.voice, userId))
  const meId = useAuthStore((s) => s.user?.id)
  const spot = callId && channelId && userId !== meId ? { callId, channelId, voice } : null
  const moderation = useVoiceModerationOf(serverId, userId, spot)
  if (!moderation.spot) return null
  return <VoiceModerationSection spot={moderation.spot} userId={userId} name={name} powers={moderation.powers} targets={moderation.targets} onDone={onDone} />
}
