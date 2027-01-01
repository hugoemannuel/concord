import type { TimedEvent } from './telemetryOutbox'

// Os eventos da voz entre uma amostra e outra (conexão e sinais do celular, docs/adr/0070), na ordem em que
// aconteceram e com a hora de cada um, até a telemetria levar. Cada evento fica marcado com a chamada em que
// aconteceu: a sessão de uma chamada nunca leva o que é de outra. Puro.

/** Evento guardado há mais que isso já não vale: descarta. */
const MAX_AGE_MS = 5 * 60_000
/** O backend aceita até 10 por sessão; os mais novos ficam. */
const MAX_EVENTS = 8

/** Sem sessão de voz (entrada que falhou, chamada curta), só estes valem uma sessão só para eles. */
const WORTH_A_SESSION = new Set(['conexao_falhou', 'reconectou'])

/** Eventos de uma chamada que não tem sessão ('' = a entrada falhou antes de ter id). */
export interface StrayEvents {
  callId: string
  events: TimedEvent[]
}

export interface CallEventLog {
  add(type: string, detail?: string): void
  /** Há falha ou queda guardada? */
  pending(): boolean
  /** Os eventos dessa chamada; leva e limpa. */
  take(callId: string): TimedEvent[]
  /** As falhas e quedas das outras chamadas, agrupadas; leva e limpa (o resto delas não diz nada sozinho). */
  takeStray(current: string | null): StrayEvents[]
}

interface Logged {
  callId: string
  event: TimedEvent
}

export function createCallEventLog(now: () => number = Date.now, currentCall: () => string = () => ''): CallEventLog {
  let events: Logged[] = []

  function takeWhere(mine: (callId: string) => boolean): Logged[] {
    const fresh = events.filter((e) => now() - (e.event.at ?? 0) <= MAX_AGE_MS)
    events = fresh.filter((e) => !mine(e.callId))
    return fresh.filter((e) => mine(e.callId))
  }

  return {
    add(type, detail = '') {
      events = [...events, { callId: currentCall(), event: { type, detail, at: now() } }].slice(-MAX_EVENTS)
    },
    pending: () => events.some((e) => WORTH_A_SESSION.has(e.event.type)),
    take: (callId) => takeWhere((id) => id === callId).map((e) => e.event),
    takeStray(current) {
      const groups = new Map<string, TimedEvent[]>()
      for (const { callId, event } of takeWhere((id) => id !== current)) groups.set(callId, [...(groups.get(callId) ?? []), event])
      return [...groups].map(([callId, list]) => ({ callId, events: list })).filter((g) => g.events.some((e) => WORTH_A_SESSION.has(e.type)))
    }
  }
}

/** "4,5 s" ou "1,5 min" (detalhe técnico dos eventos). */
export function durationText(ms: number): string {
  const minutes = ms >= 60_000
  const value = (minutes ? ms / 60_000 : ms / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })
  return `${value} ${minutes ? 'min' : 's'}`
}
