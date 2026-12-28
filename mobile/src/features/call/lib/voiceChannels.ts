import type { CallInfo, CallParticipantInfo, CallStateResponse } from '../api/calls'

/**
 * Quem está em cada canal de voz, de todos os meus servidores (o voiceList do desktop): alimenta o selo de voz do
 * trilho e o "Ativo agora". Lida uma vez (ao abrir e ao reconectar) e mantida pelos eventos `call:channel_*`.
 */
export type VoiceChannels = Record<string, CallStateResponse>

interface JoinedPayload {
  call: CallInfo
  participant: CallParticipantInfo
}

interface LeftPayload {
  call_id: string
  channel_id: string
  user_id: string
}

function without(map: VoiceChannels, channelId: string): VoiceChannels {
  const { [channelId]: _gone, ...rest } = map
  return rest
}

/** Entrou: linha nova (ou trocada, se a chamada do canal mudou) ou mais um na lista. */
function joined(map: VoiceChannels, p: JoinedPayload): VoiceChannels {
  const channelId = p.call.channel_id
  if (!channelId) return map
  const entry = map[channelId]
  const others = entry?.call?.id === p.call.id ? entry.participants.filter((q) => q.user_id !== p.participant.user_id) : []
  return { ...map, [channelId]: { call: p.call, participants: [...others, p.participant] } }
}

/** Saiu: o último leva a linha junto. */
function left(map: VoiceChannels, p: LeftPayload): VoiceChannels {
  const entry = map[p.channel_id]
  if (entry?.call?.id !== p.call_id) return map
  const participants = entry.participants.filter((q) => q.user_id !== p.user_id)
  return participants.length === 0 ? without(map, p.channel_id) : { ...map, [p.channel_id]: { ...entry, participants } }
}

const ended = (map: VoiceChannels, p: { call_id: string; channel_id: string }): VoiceChannels => (map[p.channel_id]?.call?.id === p.call_id ? without(map, p.channel_id) : map)

const APPLY: Record<string, (map: VoiceChannels, payload: never) => VoiceChannels> = {
  'call:channel_joined': joined,
  'call:channel_left': left,
  'call:channel_ended': ended
}

/** O evento muda a lista? Devolve a nova, ou a mesma se não for sobre ela. */
export const applyVoiceEvent = (map: VoiceChannels, event: { type: string; payload?: unknown }): VoiceChannels =>
  event.payload ? (APPLY[event.type]?.(map, event.payload as never) ?? map) : map

/** A lista lida de um servidor troca só as chamadas dele. */
export function replaceServerVoice(map: VoiceChannels, serverId: string, states: CallStateResponse[]): VoiceChannels {
  const kept = Object.entries(map).filter(([, entry]) => entry.call?.server_id !== serverId)
  const fresh = states.filter((s) => s.call?.channel_id && s.call.status !== 'ended' && s.participants.length > 0)
  return Object.fromEntries([...kept, ...fresh.map((s) => [s.call!.channel_id!, s] as const)])
}

/** Tem gente em algum canal de voz do servidor? */
export const hasVoice = (map: VoiceChannels, serverId: string): boolean => Object.values(map).some((entry) => entry.call?.server_id === serverId)
