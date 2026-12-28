import type { CallInfo, CallParticipantInfo, CallStateResponse } from '../api/calls'
import type { VoicePayload } from './callTypes'

// Lista dos canais de voz (quem está em cada um): canal -> estado da chamada. Lida ao abrir o servidor e mantida pelos
// eventos da sala dele, sem esperar a próxima leitura (cópia do desktop: features/call/lib/voiceList.ts e liveBadge.ts).

export type ServerCalls = Record<string, CallStateResponse>

type ListEvent = { type: string; payload: unknown }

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

/** Chamadas em andamento por canal de voz (sem canal, acabada ou vazia fica de fora). */
export function callsByChannel(states: CallStateResponse[]): ServerCalls {
  const map: ServerCalls = {}
  for (const state of states) {
    const { call, participants } = state
    if (call?.channel_id && call.status !== 'ended' && participants.length > 0) map[call.channel_id] = state
  }
  return map
}

function withoutChannel(map: ServerCalls, channelId: string): ServerCalls {
  const { [channelId]: _gone, ...rest } = map
  return rest
}

/** Muda a chamada `callId`; chamada desconhecida: o mesmo mapa. */
function patchCall(map: ServerCalls, callId: string, change: (entry: CallStateResponse) => CallStateResponse): ServerCalls {
  const channelId = Object.keys(map).find((id) => map[id]!.call?.id === callId)
  return channelId ? { ...map, [channelId]: change(map[channelId]!) } : map
}

/** Alguém entrou: linha nova (ou trocada, se a chamada do canal mudou) ou mais um na lista. */
function onJoined(map: ServerCalls, p: JoinedPayload): ServerCalls {
  const channelId = p.call?.channel_id
  if (!channelId) return map
  const entry = map[channelId]
  if (entry?.call?.id !== p.call.id) return { ...map, [channelId]: { call: p.call, participants: [p.participant], screen_sharing: [] } }
  const others = entry.participants.filter((q) => q.user_id !== p.participant.user_id)
  return { ...map, [channelId]: { ...entry, participants: [...others, p.participant] } }
}

/** Alguém saiu: some da lista e do selo de ao vivo; o último leva a linha junto. */
function onLeft(map: ServerCalls, p: LeftPayload): ServerCalls {
  const entry = map[p.channel_id]
  if (entry?.call?.id !== p.call_id) return map
  const participants = entry.participants.filter((q) => q.user_id !== p.user_id)
  if (participants.length === 0) return withoutChannel(map, p.channel_id)
  return { ...map, [p.channel_id]: { ...entry, participants, screen_sharing: (entry.screen_sharing ?? []).filter((id) => id !== p.user_id) } }
}

const onEnded = (map: ServerCalls, p: EndedPayload): ServerCalls => (map[p.channel_id]?.call?.id === p.call_id ? withoutChannel(map, p.channel_id) : map)

const onLive = (map: ServerCalls, p: LivePayload): ServerCalls =>
  patchCall(map, p.call_id, (entry) => {
    const others = (entry.screen_sharing ?? []).filter((id) => id !== p.user_id)
    return { ...entry, screen_sharing: p.active ? [...others, p.user_id] : others }
  })

const onLock = (map: ServerCalls, p: LockPayload): ServerCalls =>
  patchCall(map, p.call_id, (entry) => ({ ...entry, call: entry.call && { ...entry.call, locked: p.locked } }))

const onVoice = (map: ServerCalls, p: VoicePayload): ServerCalls =>
  patchCall(map, p.call_id, (entry) => {
    const { muted, deafened, server_muted, server_deafened } = p
    return { ...entry, participants: entry.participants.map((q) => (q.user_id === p.user_id ? { ...q, muted, deafened, server_muted, server_deafened } : q)) }
  })

const HANDLERS: Record<string, ((map: ServerCalls, payload: never) => ServerCalls) | undefined> = {
  'call:channel_joined': onJoined,
  'call:channel_left': onLeft,
  'call:channel_ended': onEnded,
  'call:live': onLive,
  'call:lock': onLock,
  'call:voice': onVoice
}

/** Aplica um evento da sala do servidor à lista; o que não é dela devolve o mesmo mapa. */
export function applyListEvent(map: ServerCalls, { type, payload }: ListEvent): ServerCalls {
  const handler = HANDLERS[type]
  return handler && payload ? handler(map, payload as never) : map
}
