import type { CallStateResponse } from '../api/calls'
import type { CallUserInfo, VoiceState } from './callTypes'
import type { ScreenSharePayload, VoicePayload } from './callWsPayloads'

// O que os eventos call:left, call:screen e call:voice mudam no estado da chamada. Puro;
// extraído do callStore.

interface Roster {
  participants: CallUserInfo[]
  screenSharers: string[]
  screenWatchers: Record<string, CallUserInfo[]>
}

/** Alguém saiu: some da lista, das telas e de quem assiste. */
export function withoutPerson(s: Roster, userId: string): Roster {
  const watchers = Object.entries(s.screenWatchers)
    .filter(([sharerId]) => sharerId !== userId)
    .map(([sharerId, list]) => [sharerId, list.filter((w) => w.id !== userId)] as const)
  return {
    participants: s.participants.filter((p) => p.id !== userId),
    screenSharers: s.screenSharers.filter((id) => id !== userId),
    screenWatchers: Object.fromEntries(watchers)
  }
}

/** Alguém abriu ou encerrou a transmissão. Transmissão nova começa pausada: só a que acabou perde o foco. */
export function withScreen(
  s: Roster & { focusedScreenUserId: string | null },
  p: ScreenSharePayload
): Roster & { focusedScreenUserId: string | null } {
  const { id } = p.user
  const participants = s.participants.some((q) => q.id === id) ? s.participants : [...s.participants, p.user]
  if (p.active) {
    return { ...pick(s), participants, screenSharers: Array.from(new Set([...s.screenSharers, id])) }
  }
  const screenWatchers = { ...s.screenWatchers }
  delete screenWatchers[id]
  return {
    participants,
    screenWatchers,
    screenSharers: s.screenSharers.filter((sharer) => sharer !== id),
    focusedScreenUserId: s.focusedScreenUserId === id ? null : s.focusedScreenUserId
  }
}

const pick = (
  s: Roster & { focusedScreenUserId: string | null }
): Roster & { focusedScreenUserId: string | null } => ({
  participants: s.participants,
  screenSharers: s.screenSharers,
  screenWatchers: s.screenWatchers,
  focusedScreenUserId: s.focusedScreenUserId
})

interface Voices {
  callId: string | null
  /** Listas dos canais de voz do servidor (inclusive de chamadas em que não estou). */
  serverCalls: Record<string, CallStateResponse>
  voiceStates: Record<string, VoiceState>
}

/** Alguém mutou ou ensurdeceu: vale na minha chamada e na lista do canal de voz. */
export function withVoice(
  s: Voices,
  p: VoicePayload
): Pick<Voices, 'serverCalls' | 'voiceStates'> {
  const [serverMuted, serverDeafened] = [Boolean(p.server_muted), Boolean(p.server_deafened)]
  const inList = {
    muted: p.muted,
    deafened: p.deafened,
    server_muted: serverMuted,
    server_deafened: serverDeafened
  }
  const serverCalls = Object.entries(s.serverCalls).map(([channelId, entry]) => {
    if (entry.call?.id !== p.call_id) return [channelId, entry] as const
    const participants = entry.participants.map((q) =>
      q.user_id === p.user_id ? { ...q, ...inList } : q
    )
    return [channelId, { ...entry, participants }] as const
  })
  const mine = { muted: p.muted, deafened: p.deafened, serverMuted, serverDeafened }
  return {
    serverCalls: Object.fromEntries(serverCalls),
    voiceStates: s.callId === p.call_id ? { ...s.voiceStates, [p.user_id]: mine } : s.voiceStates
  }
}
