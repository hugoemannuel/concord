import type { CallParticipantInfo, CallStateResponse } from '../../call/api/calls'

/**
 * A pessoa é visitante DESTE servidor (selo "Visitante"). O guest_of diz de
 * qual servidor ela é visitante agora, em qualquer lugar: quem pegou vaga numa
 * partida de outro servidor continua membro comum no próprio. Puro.
 */
export function isGuestOf(p: Pick<CallParticipantInfo, 'guest_of'>, serverId: string | undefined): boolean {
  return Boolean(serverId) && p.guest_of === serverId
}

/** Quem está na call como visitante deste servidor (selo "Visitante"). Puro. */
export function guestIdsOf(state: Pick<CallStateResponse, 'call' | 'participants'>): string[] {
  const serverId = state.call?.server_id ?? undefined
  return state.participants.filter((p) => isGuestOf(p, serverId)).map((p) => p.user_id)
}
