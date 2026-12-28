import { Ionicons } from '@expo/vector-icons'
import { colors } from '../../../shared/theme/tokens'
import { useVoiceChannelsStore } from '../store/voiceChannelsStore'

/** O canal de voz está com a sala trancada (entrar pede permissão a quem está dentro)? */
export const useRoomLocked = (channelId: string): boolean => useVoiceChannelsStore((s) => s.channels[channelId]?.call?.locked === true)

/** Cadeado ao lado do nome do canal de voz com a sala trancada. */
export function VoiceRoomLock({ channelId }: { channelId: string }) {
  if (!useRoomLocked(channelId)) return null
  return <Ionicons name="lock-closed" size={14} color={colors.interactiveNormal} />
}
