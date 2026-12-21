import type { GroupCallPayload, GroupCalls } from './groupCalls'
import { ringsForMe } from './groupCalls'

/** O que o acompanhamento das chamadas em grupo lê e escreve (injetado nos testes). */
export interface GroupCallEventDeps {
  meId: () => string | undefined
  list: () => Promise<GroupCallPayload[]>
  apply: (payload: GroupCallPayload) => void
  replaceAll: (list: GroupCallPayload[]) => void
  calls: () => GroupCalls
  /** A chamada que toca para mim, se for de um grupo. */
  ringingGroupCallId: () => string | null
  stopRinging: () => void
}

/** Atendi em outro aparelho, venceu ou acabou: o toque daqui para. */
function dropStaleRing(deps: GroupCallEventDeps): void {
  const callId = deps.ringingGroupCallId()
  if (callId && !ringsForMe(deps.calls(), callId, deps.meId())) deps.stopRinging()
}

/** Quantas vezes reler quando chega evento durante a leitura (ela pode já estar velha). */
const MAX_READS = 3

export interface GroupCallTracker {
  handle: (event: { type: string; payload: unknown }) => void
  /** Relê a lista ao abrir o app e a cada reconexão: os eventos da queda se perderam. */
  reload: () => Promise<void>
}

export function createGroupCallTracker(deps: GroupCallEventDeps): GroupCallTracker {
  let events = 0
  return {
    handle: (event) => {
      // O convite também conta: a lista pedida antes dele ainda não me tem como chamado.
      if (event.type === 'call:group' || event.type === 'call:invite') events++
      if (event.type !== 'call:group') return
      const payload = event.payload as GroupCallPayload
      deps.apply(payload)
      // Só a chamada que toca para o próprio toque: o convite chega antes do primeiro estado dela.
      if (payload.call_id === deps.ringingGroupCallId()) dropStaleRing(deps)
    },
    reload: async () => {
      for (let read = 0; read < MAX_READS; read++) {
        const before = events
        // Sem resposta, fica o que havia: a próxima conexão tenta de novo.
        const list = await deps.list().catch(() => null)
        if (!list) return
        if (events !== before) continue
        deps.replaceAll(list)
        dropStaleRing(deps)
        return
      }
    }
  }
}
