import type { CallInfo, CallParticipantInfo, CallStateResponse } from '../api/calls'
import type { VoicePayload } from './callTypes'

/**
 * Quem está em cada canal de voz, de todos os meus servidores (o voiceList e o liveBadge do desktop): alimenta a lista de
 * canais, o "quem está aqui" antes de entrar, o selo de voz do trilho e o "Ativo agora". Lida ao abrir e ao reconectar e
 * mantida pelos eventos da sala de cada servidor.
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
type EndedPayload = Omit<LeftPayload, 'user_id'>
interface LivePayload {
  call_id: string
  user_id: string
  active: boolean
}
interface LockPayload {
  call_id: string
  locked: boolean
}

function without(map: VoiceChannels, channelId: string): VoiceChannels {
  const { [channelId]: _gone, ...rest } = map
  return rest
}

/** Muda a chamada `callId`; chamada desconhecida: o mesmo mapa. */
function patchCall(map: VoiceChannels, callId: string, change: (entry: CallStateResponse) => CallStateResponse): VoiceChannels {
  const channelId = Object.keys(map).find((id) => map[id]!.call?.id === callId)
  return channelId ? { ...map, [channelId]: change(map[channelId]!) } : map
}

/** Entrou: linha nova (ou trocada, se a chamada do canal mudou) ou mais um na lista. */
function joined(map: VoiceChannels, p: JoinedPayload): VoiceChannels {
  const channelId = p.call.channel_id
  if (!channelId) return map
  const entry = map[channelId]
  if (entry?.call?.id !== p.call.id) return { ...map, [channelId]: { call: p.call, participants: [p.participant], screen_sharing: [] } }
  const others = entry.participants.filter((q) => q.user_id !== p.participant.user_id)
  return { ...map, [channelId]: { ...entry, participants: [...others, p.participant] } }
}

/** Saiu: some da lista e do selo de ao vivo; o último leva a linha junto. */
function left(map: VoiceChannels, p: LeftPayload): VoiceChannels {
  const entry = map[p.channel_id]
  if (entry?.call?.id !== p.call_id) return map
  const participants = entry.participants.filter((q) => q.user_id !== p.user_id)
  if (participants.length === 0) return without(map, p.channel_id)
  return { ...map, [p.channel_id]: { ...entry, participants, screen_sharing: (entry.screen_sharing ?? []).filter((id) => id !== p.user_id) } }
}

const ended = (map: VoiceChannels, p: EndedPayload): VoiceChannels => (map[p.channel_id]?.call?.id === p.call_id ? without(map, p.channel_id) : map)

const live = (map: VoiceChannels, p: LivePayload): VoiceChannels =>
  patchCall(map, p.call_id, (entry) => {
    const others = (entry.screen_sharing ?? []).filter((id) => id !== p.user_id)
    return { ...entry, screen_sharing: p.active ? [...others, p.user_id] : others }
  })

const lock = (map: VoiceChannels, p: LockPayload): VoiceChannels =>
  patchCall(map, p.call_id, (entry) => ({ ...entry, call: entry.call && { ...entry.call, locked: p.locked } }))

const voice = (map: VoiceChannels, p: VoicePayload): VoiceChannels =>
  patchCall(map, p.call_id, (entry) => {
    const { muted, deafened, server_muted, server_deafened } = p
    return { ...entry, participants: entry.participants.map((q) => (q.user_id === p.user_id ? { ...q, muted, deafened, server_muted, server_deafened } : q)) }
  })

const APPLY: Record<string, ((map: VoiceChannels, payload: never) => VoiceChannels) | undefined> = {
  'call:channel_joined': joined,
  'call:channel_left': left,
  'call:channel_ended': ended,
  'call:live': live,
  'call:lock': lock,
  'call:voice': voice
}

/** O evento muda a lista? Devolve a nova, ou a mesma se não for sobre ela. */
export const applyVoiceEvent = (map: VoiceChannels, event: { type: string; payload?: unknown }): VoiceChannels =>
  event.payload ? (APPLY[event.type]?.(map, event.payload as never) ?? map) : map

/** A lista lida de um servidor troca só as chamadas dele (sem canal, acabada ou vazia fica de fora). */
export function replaceServerVoice(map: VoiceChannels, serverId: string, states: CallStateResponse[]): VoiceChannels {
  const kept = Object.entries(map).filter(([, entry]) => entry.call?.server_id !== serverId)
  const fresh = states.filter((s) => s.call?.channel_id && s.call.status !== 'ended' && s.participants.length > 0)
  return Object.fromEntries([...kept, ...fresh.map((s) => [s.call!.channel_id!, s] as const)])
}

/** Só os canais de um servidor. */
export const serverVoice = (map: VoiceChannels, serverId: string | null): VoiceChannels =>
  Object.fromEntries(Object.entries(map).filter(([, entry]) => entry.call?.server_id === serverId))

/** Tem gente em algum canal de voz do servidor? */
export const hasVoice = (map: VoiceChannels, serverId: string): boolean => Object.values(map).some((entry) => entry.call?.server_id === serverId)
