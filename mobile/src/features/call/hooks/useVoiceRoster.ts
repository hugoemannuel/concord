import { useIsFocused } from 'expo-router'
import { useEffect, useState } from 'react'
import { onRealtimeReconnect } from '../../../shared/api/realtime'
import { onWsEvent } from '../../../shared/api/ws'
import { useAppActive } from '../../profile/hooks/pauseSignals'
import { listServerCalls } from '../api/calls'
import { rosterFromCalls, type VoiceRosterMember } from '../lib/voiceRoster'
import { useCallSessionStore } from '../store/callSessionStore'

const REFRESH_MS = 20_000

/** Alguém entrou, saiu ou a chamada de um canal acabou (eventos da sala do servidor). */
const isVoiceListEvent = (type: string): boolean => type.startsWith('call:channel_')

/**
 * Quem está em cada canal de voz do servidor aberto: busca ao abrir, quando alguém entra ou sai (eventos
 * call:channel_*), a cada 20 s, ao reconectar e quando entro ou saio de uma chamada. Só com a lista na tela:
 * numa chamada ela costuma estar coberta (ou o app em segundo plano) por horas; ao voltar, busca na hora.
 */
export function useVoiceRoster(serverId: string | null): Record<string, VoiceRosterMember[]> {
  const [roster, setRoster] = useState<Record<string, VoiceRosterMember[]>>({})
  const callId = useCallSessionStore((s) => s.callId)
  const focused = useIsFocused()
  const appActive = useAppActive()
  const onScreen = focused && appActive

  useEffect(() => {
    if (!serverId) {
      setRoster({})
      return
    }
    if (!onScreen) return
    let active = true
    const refresh = (): void => {
      listServerCalls(serverId)
        .then((calls) => active && setRoster(rosterFromCalls(calls)))
        .catch(() => {})
    }
    refresh()
    const timer = setInterval(refresh, REFRESH_MS)
    const offReconnect = onRealtimeReconnect(refresh)
    const offEvents = onWsEvent((event) => {
      if (isVoiceListEvent(event.type)) refresh()
    })
    return () => {
      active = false
      clearInterval(timer)
      offReconnect()
      offEvents()
    }
  }, [serverId, callId, onScreen])

  return roster
}
