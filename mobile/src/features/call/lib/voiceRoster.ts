import type { CallStateResponse } from '../api/calls'
import { stateToPeople } from './callResync'
import type { CallUser, VoiceState } from './callTypes'

/** Quem está num canal de voz, com o microfone e o fone (a linha embaixo do canal). */
export interface VoiceRosterMember extends CallUser {
  voice: VoiceState
}

/** `GET /calls/active?scope=server` no formato da lista de canais: canal de voz -> quem está nele. */
export function rosterFromCalls(calls: CallStateResponse[]): Record<string, VoiceRosterMember[]> {
  const roster: Record<string, VoiceRosterMember[]> = {}
  for (const state of calls) {
    const channelId = state.call?.channel_id
    if (!channelId || state.call?.status === 'ended') continue
    const { people, voice } = stateToPeople(state, null)
    if (people.length > 0) roster[channelId] = people.map((p) => ({ ...p, voice: voice[p.id]! }))
  }
  return roster
}
