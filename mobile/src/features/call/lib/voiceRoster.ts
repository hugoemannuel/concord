import { stateToPeople } from './callResync'
import type { CallUser, VoiceState } from './callTypes'
import { guestIdsOf } from '../../guests/lib/guestRoster'
import type { VoiceChannels } from './voiceChannels'

/** Quem está num canal de voz, com o microfone, o fone e se está ao vivo (a linha embaixo do canal). */
export interface VoiceRosterMember extends CallUser {
  voice: VoiceState
  /** Está transmitindo a tela. */
  live?: boolean
  /** Entrou por um link de visitante deste servidor (selo "Visitante"). */
  guest?: boolean
}

/** A lista dos canais de voz no formato das linhas: canal de voz -> quem está nele. */
export function rosterFromCalls(calls: VoiceChannels): Record<string, VoiceRosterMember[]> {
  const roster: Record<string, VoiceRosterMember[]> = {}
  for (const [channelId, state] of Object.entries(calls)) {
    const { people, voice } = stateToPeople(state, null)
    const live = state.screen_sharing ?? []
    const guests = guestIdsOf(state)
    roster[channelId] = people.map((p) => ({ ...p, voice: voice[p.id]!, live: live.includes(p.id), guest: guests.includes(p.id) }))
  }
  return roster
}
