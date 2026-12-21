import { useEffect } from 'react'
import { onWsEvent } from '../../../shared/api/ws'
import type { AgeGateState } from '../api/ageGate'
import { gateView, type GateView } from '../lib/ageGate'
import { AGE_GATE_EVENT, useAgeGateStore } from '../store/ageGateStore'

/**
 * O que cobre o canal aberto (ver gateView). Todo canal 18+ que abre confere de novo com o servidor, e o evento
 * dele vale na hora: a confirmação pode ter mudado em outro aparelho.
 */
export function useChannelGate(restricted: boolean, channelId: string): GateView {
  const state = useAgeGateStore((s) => s.state)
  const failed = useAgeGateStore((s) => s.failed)

  useEffect(() => {
    if (!restricted) return
    void useAgeGateStore.getState().load()
    return onWsEvent((event) => {
      if (event.type === AGE_GATE_EVENT) useAgeGateStore.getState().apply(event.payload as AgeGateState)
    })
  }, [restricted, channelId])

  return gateView(restricted, state, failed)
}
