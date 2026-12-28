import { useIsFocused } from 'expo-router'
import { useEffect, useMemo } from 'react'
import { onRealtimeReconnect } from '../../../shared/api/realtime'
import { onWsEvent } from '../../../shared/api/ws'
import { useAppActive } from '../../profile/hooks/pauseSignals'
import { listServerCalls } from '../api/calls'
import { rosterFromCalls, type VoiceRosterMember } from '../lib/voiceRoster'
import { useCallSessionStore } from '../store/callSessionStore'
import { useVoiceListStore } from '../store/voiceListStore'

const REFRESH_MS = 20_000

/**
 * Quem está em cada canal de voz do servidor aberto. Os eventos da sala do servidor mudam a lista na hora (entrar,
 * sair, mudo, ao vivo, cadeado); a busca é ao abrir, a cada 20 s, ao reconectar e quando entro ou saio de uma chamada,
 * só com a lista na tela: numa chamada ela costuma estar coberta (ou o app em segundo plano) por horas.
 */
export function useVoiceRoster(serverId: string | null): Record<string, VoiceRosterMember[]> {
  const calls = useVoiceListStore((s) => s.calls)
  const callId = useCallSessionStore((s) => s.callId)
  const focused = useIsFocused()
  const appActive = useAppActive()
  const onScreen = focused && appActive

  useEffect(() => {
    useVoiceListStore.getState().open(serverId)
    if (!serverId) return
    return onWsEvent((event) => useVoiceListStore.getState().apply(event))
  }, [serverId])

  useEffect(() => {
    if (!serverId || !onScreen) return
    let active = true
    const refresh = (): void => {
      listServerCalls(serverId)
        .then((states) => active && useVoiceListStore.getState().replace(serverId, states))
        .catch(() => {})
    }
    refresh()
    const timer = setInterval(refresh, REFRESH_MS)
    const offReconnect = onRealtimeReconnect(refresh)
    return () => {
      active = false
      clearInterval(timer)
      offReconnect()
    }
  }, [serverId, callId, onScreen])

  return useMemo(() => rosterFromCalls(calls), [calls])
}
