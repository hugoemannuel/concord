// A chamada em andamento em cada grupo meu, como o servidor conta (evento call:group e
// GET /calls/groups). Só ids: os nomes e as fotos vêm da conversa. Puro, sem React.

/** O estado que o servidor manda (backend/internal/call/group_state.go). */
export interface GroupCallPayload {
  conversation_id: string
  call_id: string
  started_at?: string
  participants: string[]
  ringing: string[]
  ended?: boolean
}

export interface GroupCall {
  callId: string
  conversationId: string
  participants: string[]
  /** Quem ela está chamando agora. */
  ringing: string[]
}

export type GroupCalls = Record<string, GroupCall>

const toGroupCall = (p: GroupCallPayload): GroupCall => ({
  callId: p.call_id,
  conversationId: p.conversation_id,
  participants: p.participants ?? [],
  ringing: p.ringing ?? []
})

/**
 * Aplica um call:group. O fim só vale para a chamada que ele diz: outra pode ter começado
 * no mesmo grupo antes de o aviso chegar.
 */
export function applyGroupCall(calls: GroupCalls, p: GroupCallPayload): GroupCalls {
  if (!p.ended) return { ...calls, [p.conversation_id]: toGroupCall(p) }
  if (calls[p.conversation_id]?.callId !== p.call_id) return calls
  const rest = { ...calls }
  delete rest[p.conversation_id]
  return rest
}

/** A lista lida do servidor substitui tudo: o que se perdeu na queda some. */
export function groupCallsFrom(list: GroupCallPayload[]): GroupCalls {
  return Object.fromEntries(list.map((p) => [p.conversation_id, toGroupCall(p)]))
}

/** A chamada ainda toca para mim? Sem ela na lista, não. */
export function ringsForMe(calls: GroupCalls, callId: string, meId: string | undefined): boolean {
  const call = Object.values(calls).find((c) => c.callId === callId)
  return !!call && !!meId && call.ringing.includes(meId)
}

/** Participantes do grupo que não estão na chamada (para chamar), sem mim. */
export function missingFromCall<T extends { id: string }>(
  members: T[],
  call: GroupCall | undefined,
  meId: string | undefined
): T[] {
  return members.filter((m) => m.id !== meId && !call?.participants.includes(m.id))
}

/** "1 pessoa", "3 pessoas". */
export function peopleCount(n: number): string {
  return n === 1 ? '1 pessoa' : `${n} pessoas`
}

/** A linha do grupo na lista de conversas, com chamada em andamento (null sem ela). */
export const groupCallSubtitle = (call: GroupCall | undefined): string | null => (call ? `Em chamada · ${peopleCount(call.participants.length)}` : null)
