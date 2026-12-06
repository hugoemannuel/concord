import { create } from 'zustand'
import { useCallSessionStore } from './callSessionStore'

/**
 * Desde quando estou na chamada atual (o cronômetro da tela). Começa quando a chamada fica ativa e só zera quando
 * ela termina ou troca: minimizar a tela ou reconectar não reinicia a contagem.
 */
interface CallClockState {
  startedAt: number | null
  callId: string | null
}

export const useCallClockStore = create<CallClockState>()(() => ({ startedAt: null, callId: null }))

/** Liga o relógio às fases da sessão (chamado uma vez; `now` injetável no teste). */
export function trackCallClock(now: () => number = Date.now): () => void {
  return useCallSessionStore.subscribe(({ phase, callId }) => {
    const clock = useCallClockStore.getState()
    if (phase === 'idle' || (clock.callId && callId !== clock.callId)) {
      if (clock.startedAt !== null || clock.callId !== null) useCallClockStore.setState({ startedAt: null, callId: null })
      if (phase === 'idle') return
    }
    if (phase === 'active' && useCallClockStore.getState().startedAt === null) useCallClockStore.setState({ startedAt: now(), callId })
  })
}
