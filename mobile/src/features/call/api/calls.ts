import { request } from '../../../shared/api/client'
import type { CallKind, CallUser } from '../lib/callTypes'
import type { GroupCallPayload } from '../lib/groupCalls'

export interface CallInfo {
  id: string
  type: CallKind
  conversation_id?: string | null
  channel_id?: string | null
  server_id?: string | null
  initiator_id: string
  status: 'ringing' | 'active' | 'ended'
  /** Sala trancada: entrar pede permissão a quem está dentro. */
  locked?: boolean
}

export interface CallParticipantInfo extends Partial<CallUser> {
  user_id: string
  muted?: boolean
  deafened?: boolean
  server_muted?: boolean
  server_deafened?: boolean
  /** Visitante deste servidor (entrou por link de convite de visitante). */
  guest_of?: string
}

export interface CallStateResponse {
  call: CallInfo | null
  participants: CallParticipantInfo[]
  /** Se quem consultou pode trancar/destrancar e responder pedidos nesta call. */
  can_lock?: boolean
  /** Quem está transmitindo a tela, e quem assiste cada transmissão. */
  screen_sharing?: string[]
  screen_watchers?: Record<string, CallUser[]>
}

export type StartCallInput = { type: 'channel'; channel_id: string } | { type: 'dm' | 'group'; conversation_id: string }

export const startCall = (input: StartCallInput): Promise<CallInfo> =>
  request<CallInfo>('/calls', { method: 'POST', body: JSON.stringify(input) })

/** Eu entraria agora neste canal? Rejeita com o mesmo erro de entrar (cheio, 18+, sem permissão). */
export const canJoinChannel = (channelId: string): Promise<void> => request<void>(`/calls/can-join?channel_id=${encodeURIComponent(channelId)}`)

export const getCallToken = (callId: string): Promise<{ token: string }> =>
  request<{ token: string }>(`/calls/${encodeURIComponent(callId)}/token`, { method: 'POST' })

/** Credencial da segunda conexão da minha transmissão (`<userId>:screen`): só publica a tela e o som dela. */
export const getScreenToken = (callId: string): Promise<{ token: string }> =>
  request<{ token: string }>(`/calls/${encodeURIComponent(callId)}/screen-token`, { method: 'POST' })

export const getCallState = (callId: string): Promise<CallStateResponse> =>
  request<CallStateResponse>(`/calls/${encodeURIComponent(callId)}/state`)

export const endCallRequest = (callId: string): Promise<{ message: string }> =>
  request<{ message: string }>(`/calls/${encodeURIComponent(callId)}`, { method: 'DELETE' })

/** Atende a DM que toca, ou entra na chamada de um grupo (atendendo ou depois). Só responde com a entrada registrada. */
export const acceptCall = (callId: string): Promise<void> => request<void>(`/calls/${encodeURIComponent(callId)}/accept`, { method: 'POST' })

/** O app voltou de uma queda: registra de novo, sem me tirar de outra chamada (409: estou em outra, em outro aparelho). */
export const rejoinCall = (callId: string): Promise<void> => request<void>(`/calls/${encodeURIComponent(callId)}/accept?rejoin=1`, { method: 'POST' })

/** As chamadas em andamento nos meus grupos. */
export const listGroupCalls = (): Promise<GroupCallPayload[]> => request<GroupCallPayload[]>('/calls/groups')

/** Chama de novo as pessoas escolhidas entre quem não entrou na chamada do grupo; devolve quem está sendo chamado agora. */
export const ringGroupCall = (callId: string, userIds: string[]): Promise<{ ringing: string[] }> =>
  request<{ ringing: string[] }>(`/calls/${encodeURIComponent(callId)}/ring`, { method: 'POST', body: JSON.stringify({ user_ids: userIds }) })

/** A chamada tocando (ou ativa) numa DM: é como o app descobre o toque depois de abrir pelo push. */
export const getActiveDmCall = (conversationId: string): Promise<CallStateResponse> =>
  request<CallStateResponse>(`/calls/active?scope=dm&id=${encodeURIComponent(conversationId)}`)

/** Quem está em cada canal de voz do servidor. */
export const listServerCalls = (serverId: string): Promise<CallStateResponse[]> =>
  request<CallStateResponse[]>(`/calls/active?scope=server&id=${encodeURIComponent(serverId)}`)

const participant = (callId: string, userId: string): string => `/calls/${encodeURIComponent(callId)}/participants/${encodeURIComponent(userId)}`

/** Silenciar no servidor (ou liberar a fala): vale para todos, até alguém da moderação tirar. */
export const setServerMute = (callId: string, userId: string, muted: boolean): Promise<void> =>
  request<void>(`${participant(callId, userId)}/server-mute`, { method: 'POST', body: JSON.stringify({ muted }) })

/** Ensurdecer no servidor (ou liberar o áudio). */
export const setServerDeafen = (callId: string, userId: string, deafened: boolean): Promise<void> =>
  request<void>(`${participant(callId, userId)}/server-deafen`, { method: 'POST', body: JSON.stringify({ deafened }) })

/** Tira a pessoa da chamada. */
export const disconnectParticipant = (callId: string, userId: string): Promise<void> => request<void>(participant(callId, userId), { method: 'DELETE' })

/** Leva a pessoa para outro canal de voz do servidor. */
export const moveToVoiceChannel = (userId: string, channelId: string): Promise<CallInfo> =>
  request<CallInfo>('/calls/move', { method: 'POST', body: JSON.stringify({ user_id: userId, channel_id: channelId }) })
