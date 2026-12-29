import { useShallow } from 'zustand/react/shallow'
import { useAuthStore } from '../../auth/store/authStore'
import { useVoiceModerationOf } from '../hooks/useVoiceModeration'
import { useCallSessionStore } from '../store/callSessionStore'
import { serverVoice } from '../lib/voiceChannels'
import { voiceSpotOf, type VoiceSpot } from '../lib/voiceModeration'
import { useParticipantsStore, voiceOf } from '../store/participantsStore'
import { useVoiceChannelsStore } from '../store/voiceChannelsStore'
import { VoiceModerationSection } from './VoiceModerationSection'

interface CallVoiceModerationProps {
  serverId: string
  userId: string
  name: string
  onDone: () => void
}

/** Na chamada em que estou o estado da voz vem dela mesma, que muda na hora. */
function useSpotInMyCall(userId: string): VoiceSpot | null {
  const callId = useCallSessionStore((s) => s.callId)
  const channelId = useCallSessionStore((s) => s.channelId)
  const here = useParticipantsStore((s) => s.people.some((p) => p.id === userId))
  const voice = useParticipantsStore((s) => voiceOf(s.voice, userId))
  return callId && channelId && here ? { callId, channelId, voice } : null
}

/** A moderação de voz na folha de alguém da minha chamada ou de outro canal de voz do servidor. */
export function CallVoiceModeration({ serverId, userId, name, onDone }: CallVoiceModerationProps) {
  const meId = useAuthStore((s) => s.user?.id)
  const inMyCall = useSpotInMyCall(userId)
  const calls = useVoiceChannelsStore(useShallow((s) => serverVoice(s.channels, serverId)))
  const spot = userId === meId ? null : (inMyCall ?? voiceSpotOf(Object.values(calls), userId))
  const moderation = useVoiceModerationOf(serverId, userId, spot)
  if (!moderation.spot) return null
  return <VoiceModerationSection spot={moderation.spot} userId={userId} name={name} powers={moderation.powers} targets={moderation.targets} onDone={onDone} />
}
