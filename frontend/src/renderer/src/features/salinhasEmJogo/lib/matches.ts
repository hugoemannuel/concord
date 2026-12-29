import type { MatchView, SeatView, Side } from '../api/salinhas'

/** A tela do painel, sob o hub de Melhorias (acende o diamante). */
export const SALINHAS_PATH = '/melhorias/salinhas-em-jogo'

export function matchPath(id: string): string {
  return `${SALINHAS_PATH}/${id}`
}

/** Os lugares de um lado, na ordem. */
export function seatsOf(match: MatchView, side: Side): SeatView[] {
  return match.seats.filter((s) => s.side === side).sort((a, b) => a.position - b.position)
}

export function isFree(seat: SeatView): boolean {
  return seat.user_id === null && !seat.placeholder
}

export function freeSeats(match: MatchView, side: Side = 'a'): number {
  return seatsOf(match, side).filter(isFree).length
}

/** "Time completo", "1 vaga livre", "3 vagas livres". */
export function freeLabel(n: number): string {
  if (n <= 0) return 'Time completo'
  return n === 1 ? '1 vaga livre' : `${n} vagas livres`
}

export function mySeat(match: MatchView, userId: string | null): SeatView | undefined {
  if (!userId) return undefined
  return match.seats.find((s) => s.user_id === userId)
}

/** O primeiro de cada lado (quem publicou ou quem aceitou o desafio) não solta o lugar. */
export function isCaptain(match: MatchView, userId: string | null): boolean {
  return mySeat(match, userId)?.position === 0
}

/** Lugares com gente (nome ou "já temos"). */
export function filledCount(match: MatchView): number {
  return match.seats.filter((s) => !isFree(s)).length
}

const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

/** "Hoje, 21:00", "Amanhã, 20:00" ou "Sáb, 16:00" (no fuso do aparelho). */
export function startsLabel(iso: string, now: Date = new Date()): string {
  const d = new Date(iso)
  const time = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  const tomorrow = new Date(now)
  tomorrow.setDate(now.getDate() + 1)
  if (sameDay(d, now)) return `Hoje, ${time}`
  if (sameDay(d, tomorrow)) return `Amanhã, ${time}`
  return `${WEEKDAYS[d.getDay()]}, ${time}`
}

/** O que a pessoa pode fazer com a partida no cartão. */
export type CardAction =
  | { kind: 'mine' }
  | { kind: 'claim'; side?: Side }
  | { kind: 'accept'; serverId: string }
  /** Membro de outro servidor sem Gerenciar servidor: quem gerencia aceita. */
  | { kind: 'needsManager' }
  | { kind: 'full' }
  | { kind: 'none' }

export interface Viewer {
  userId: string | null
  /** Os servidores de que a pessoa é membro. */
  serverIds: string[]
  /** Os servidores em que a pessoa pode aceitar desafios (Gerenciar servidor). */
  manages?: string[]
}

export function cardAction(match: MatchView, viewer: Viewer): CardAction {
  if (mySeat(match, viewer.userId)) return { kind: 'mine' }
  if (match.audience === 'server') {
    if (!viewer.serverIds.includes(match.server.id)) return { kind: 'none' }
    return freeSeats(match) > 0 ? { kind: 'claim' } : { kind: 'full' }
  }
  return match.kind === 'vagas' ? vagaAction(match) : duelAction(match, viewer)
}

function vagaAction(match: MatchView): CardAction {
  return freeSeats(match, 'a') > 0 ? { kind: 'claim' } : { kind: 'full' }
}

function duelAction(match: MatchView, viewer: Viewer): CardAction {
  const member = (id: string): boolean => viewer.serverIds.includes(id)
  if (member(match.server.id))
    return freeSeats(match, 'a') > 0 ? { kind: 'claim', side: 'a' } : { kind: 'full' }
  if (!match.challenger) {
    const others = viewer.serverIds.filter((id) => id !== match.server.id)
    const mine = others.find((id) => viewer.manages?.includes(id))
    if (mine) return { kind: 'accept', serverId: mine }
    return others.length > 0 ? { kind: 'needsManager' } : { kind: 'none' }
  }
  if (member(match.challenger.id))
    return freeSeats(match, 'b') > 0 ? { kind: 'claim', side: 'b' } : { kind: 'full' }
  return { kind: 'none' }
}
