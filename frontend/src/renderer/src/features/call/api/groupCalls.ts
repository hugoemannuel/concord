import { request } from '../../../shared/api/client'
import type { GroupCallPayload } from '../lib/groupCalls'

/** As chamadas em andamento nos meus grupos. */
export function listGroupCalls(): Promise<GroupCallPayload[]> {
  return request<GroupCallPayload[]>('/calls/groups')
}

/** Chama de novo quem não entrou; devolve quem está sendo chamado agora. */
export function ringGroupCall(callId: string, userIds: string[]): Promise<{ ringing: string[] }> {
  return request<{ ringing: string[] }>(`/calls/${encodeURIComponent(callId)}/ring`, {
    method: 'POST',
    body: JSON.stringify({ user_ids: userIds })
  })
}
