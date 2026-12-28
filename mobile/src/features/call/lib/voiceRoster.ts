import { stateToPeople } from './callResync'
import type { CallUser, VoiceState } from './callTypes'
import type { ServerCalls } from './voiceList'

/** Quem está num canal de voz, com o microfone, o fone e se está ao vivo (a linha embaixo do canal). */
export interface VoiceRosterMember extends CallUser {
  voice: VoiceState
  /** Está transmitindo a tela. */
  live?: boolean
}

/** A lista dos canais de voz no formato das linhas: canal de voz -> quem está nele. */
export function rosterFromCalls(calls: ServerCalls): Record<string, VoiceRosterMember[]> {
  const roster: Record<string, VoiceRosterMember[]> = {}
  for (const [channelId, state] of Object.entries(calls)) {
    const { people, voice } = stateToPeople(state, null)
    const live = state.screen_sharing ?? []
    roster[channelId] = people.map((p) => ({ ...p, voice: voice[p.id]!, live: live.includes(p.id) }))
  }
  return roster
}
