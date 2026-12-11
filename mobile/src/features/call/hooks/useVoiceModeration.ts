import { useEffect, useState } from 'react'
import { useAuthStore } from '../../auth/store/authStore'
import { useServerSettingsAccess } from '../../servers/hooks/useServerSettingsAccess'
import { useServersStore } from '../../servers/store/serversStore'
import { listServerCalls } from '../api/calls'
import { moveTargets, voicePowers, voiceSpotOf, type VoicePowers, type VoiceSpot } from '../lib/voiceModeration'

const NO_POWERS: VoicePowers = { mute: false, deafen: false, disconnect: false, move: false }
const NO_CHANNELS: { id: string; name: string; type?: string }[] = []

export interface VoiceModeration {
  spot: VoiceSpot | null
  powers: VoicePowers
  targets: { id: string; name: string }[]
}

/** O que eu posso fazer com a voz de alguém do servidor, no canal em que a pessoa está. */
export function useVoiceModerationOf(serverId: string, userId: string, spot: VoiceSpot | null): VoiceModeration {
  const access = useServerSettingsAccess(serverId)
  const meId = useAuthStore((s) => s.user?.id)
  const channels = useServersStore((s) => s.channelsByServer[serverId] ?? NO_CHANNELS)
  if (!spot) return { spot: null, powers: NO_POWERS, targets: [] }
  const powers = voicePowers(access, meId, userId, spot.channelId)
  return { spot, powers, targets: moveTargets(channels, spot.channelId, powers.move) }
}

/** Busca uma vez em qual canal de voz do servidor a pessoa está (o menu do perfil não tem a call aberta). */
export function useVoiceSpot(serverId: string | undefined, userId: string): VoiceSpot | null {
  const [spot, setSpot] = useState<VoiceSpot | null>(null)
  useEffect(() => {
    if (!serverId) return
    let active = true
    listServerCalls(serverId)
      .then((calls) => active && setSpot(voiceSpotOf(calls, userId)))
      .catch(() => {})
    return () => {
      active = false
    }
  }, [serverId, userId])
  return spot
}
