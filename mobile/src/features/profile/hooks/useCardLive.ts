import { useEffect, useState } from 'react'
import { onWsEvent } from '../../../shared/api/ws'
import { useAuthStore } from '../../auth/store/authStore'
import { listServerCalls } from '../../call/api/calls'
import { useCallSessionStore } from '../../call/store/callSessionStore'
import { useScreenShareStore } from '../../call/store/screenShareStore'
import { useServerSettingsAccess } from '../../servers/hooks/useServerSettingsAccess'
import { Perm } from '../../servers/lib/permissions'
import { useServersStore } from '../../servers/store/serversStore'
import { useEffectsFocused } from '../components/EffectsFocus'
import { cardVoiceOf, liveTarget, type CardVoice, type LiveTarget } from '../lib/live/liveTarget'
import { useAppActive } from './pauseSignals'

const REFRESH_MS = 20_000

/** Em qual canal de voz do servidor a pessoa está; busca ao abrir, quando alguém entra, sai ou transmite, e a cada 20 s. */
function useCardVoice(userId: string, serverId: string | undefined): CardVoice | null {
  const [voice, setVoice] = useState<CardVoice | null>(null)
  const visible = useEffectsFocused()
  const appActive = useAppActive()
  const watching = visible && appActive
  useEffect(() => {
    if (!serverId || !watching) return
    let active = true
    const refresh = (): void => {
      listServerCalls(serverId)
        .then((calls) => active && setVoice(cardVoiceOf(calls, userId)))
        .catch(() => undefined)
    }
    refresh()
    const timer = setInterval(refresh, REFRESH_MS)
    const off = onWsEvent((event) => event.type.startsWith('call:channel_') && refresh())
    return () => {
      active = false
      clearInterval(timer)
      off()
    }
  }, [userId, serverId, watching])
  return serverId ? voice : null
}

export interface CardLive {
  /** "Em call": o nome do canal e o selo de quem transmite. */
  voice: { name: string; live: boolean } | null
  stream: LiveTarget | null
  channelName: string
}

/** A call da pessoa no perfil: em que canal está e se dá para assistir à transmissão dela. */
export function useCardLive(userId: string, serverId: string | undefined): CardLive {
  const meId = useAuthStore((s) => s.user?.id)
  const phase = useCallSessionStore((s) => s.phase)
  const callId = useCallSessionStore((s) => s.callId)
  const sharers = useScreenShareStore((s) => s.sharers)
  const access = useServerSettingsAccess(serverId ?? null)
  const voice = useCardVoice(userId, serverId)
  const channel = useServersStore((s) => (serverId && voice ? s.channelsByServer[serverId]?.find((c) => c.id === voice.channelId) : undefined))
  // Canal que eu não vejo não aparece na minha lista: o cartão também não conta onde a pessoa está.
  const stream = liveTarget({ userId, meId, call: { phase, callId }, sharers, voice: channel ? voice : null, canConnect: (id) => access.canInChannel(id, Perm.CONNECT) })
  return { voice: channel && voice ? { name: channel.name, live: voice.live } : null, stream, channelName: channel?.name ?? '' }
}
