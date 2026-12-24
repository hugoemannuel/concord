import type { MatchView, ServerRef, Side } from '../api/salinhas'
import { isFree, seatsOf } from './matches'

/** Um lugar na escalação (os "Times da partida"). */
export interface TeamSlot {
  key: string
  userId: string | null
  name: string
  avatarUrl: string | null
  /** CRIOU (quem publicou), ACEITOU (quem aceitou o desafio) ou nada. */
  tag: 'CRIOU' | 'ACEITOU' | null
  me: boolean
  /** "Já está na call": ocupado por alguém sem conta ligada à partida. */
  placeholder: boolean
  free: boolean
  /** Quem vê lidera o lado e pode tirar esta pessoa (o primeiro não sai). */
  canKick: boolean
}

export interface TeamColumn {
  side: Side
  /** Nulo no lado B de um desafio ainda sem rival. */
  server: ServerRef | null
  filled: number
  size: number
  slots: TeamSlot[]
}

function slotName(userId: string | null, displayName: string | undefined, placeholder: boolean): string {
  if (userId) return displayName || 'Jogador'
  return placeholder ? 'Já está na call' : 'Vaga aberta'
}

/** O lado como a escalação mostra. me = quem vê (para "você" e para tirar alguém). */
export function teamColumn(match: MatchView, side: Side, me: string | null): TeamColumn {
  const seats = seatsOf(match, side)
  const leads = Boolean(me) && seats[0]?.user_id === me
  const slots = seats.map((s): TeamSlot => ({
    key: `${s.side}-${s.position}`,
    userId: s.user_id,
    name: slotName(s.user_id, s.display_name, s.placeholder),
    avatarUrl: s.avatar_url ?? null,
    tag: s.position === 0 && s.user_id ? (side === 'a' ? 'CRIOU' : 'ACEITOU') : null,
    me: Boolean(me) && s.user_id === me,
    placeholder: s.placeholder,
    free: isFree(s),
    canKick: leads && s.position > 0 && s.user_id !== null
  }))
  return {
    side,
    server: side === 'a' ? match.server : match.challenger,
    filled: slots.filter((s) => !s.free).length,
    size: seats.length,
    slots
  }
}

/** Os times da partida: só o A nas vagas; A e B no desafio. */
export function teams(match: MatchView, me: string | null): TeamColumn[] {
  return match.kind === 'vagas' ? [teamColumn(match, 'a', me)] : [teamColumn(match, 'a', me), teamColumn(match, 'b', me)]
}

/** "Mugis, Danado e Dias": quem já confirmou num lado (até 5 nomes). */
export function namesLine(col: TeamColumn): string {
  const names = col.slots.filter((s) => s.userId).map((s) => s.name)
  if (names.length === 0) return ''
  const shown = names.slice(0, 5)
  const rest = names.length - shown.length
  const list = shown.length === 1 ? shown[0] : `${shown.slice(0, -1).join(', ')} e ${shown[shown.length - 1]}`
  return rest > 0 ? `${list} +${rest}` : list
}

/**
 * Se a partida aparece na seção "Salinhas em Jogo" de um servidor: as dele,
 * as que ele aceitou e as de outros ainda abertas (desafio sem rival ou vaga livre).
 */
export function showsInServer(match: MatchView, serverId: string, now: Date = new Date()): boolean {
  if (match.status !== 'open' || new Date(match.starts_at).getTime() <= now.getTime()) return false
  if (match.server.id === serverId || match.challenger?.id === serverId) return true
  if (match.kind === 'duelo') return match.challenger === null
  return seatsOf(match, 'a').some(isFree)
}

/**
 * Quem vê o post no canal: além dos servidores que a pessoa gerencia (dono),
 * o servidor aberto conta se ela tem Gerenciar servidor nele.
 */
export function withOpenServer(manages: string[] | undefined, openId: string | undefined, canManage: boolean): string[] | undefined {
  if (!canManage || !openId) return manages
  return [...(manages ?? []), openId]
}
