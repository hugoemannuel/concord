import type { CallPhase } from '../../call/lib/callTypes'
import { durationText, type CallEventLog } from './callEventLog'

// Telemetria da conexão da voz pelas fases da chamada (callSessionStore, só lido; docs/adr/0032 e 0070): quanto
// demorou para entrar e quanto tempo ficou fora quando caiu e voltou. As falhas vêm da sonda (connectionProbe).

export interface ConnectionObserver {
  observe(prev: CallPhase, next: CallPhase, callId: string): void
  /** Tempo para entrar nessa chamada (uma vez); null se não houve. O de outra chamada fica para a sessão dela. */
  takeConnectMs(callId: string): number | null
}

export function createConnectionObserver(log: CallEventLog, now: () => number = Date.now): ConnectionObserver {
  let since = now()
  let connect: { ms: number; callId: string } | null = null
  return {
    observe(prev, next, callId) {
      if (prev === next) return
      if (next === 'active' && prev === 'connecting') connect = { ms: now() - since, callId }
      if (next === 'active' && prev === 'reconnecting') log.add('reconectou', durationText(now() - since))
      since = now()
    },
    takeConnectMs(callId) {
      if (connect?.callId !== callId) return null
      const { ms } = connect
      connect = null
      return ms
    }
  }
}
