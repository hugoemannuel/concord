import { request } from '../../../shared/api/client'

/** Salinhas em Jogo (backend: internal/salinhasemjogo, #829). */
export type MatchKind = 'vagas' | 'duelo'
export type Side = 'a' | 'b'
/** Abas do painel: "mine" são as partidas em que tenho lugar. */
export type MatchTab = MatchKind | 'mine'

export interface ServerRef {
  id: string
  name: string
  icon_url: string | null
}

export interface SeatView {
  side: Side
  position: number
  user_id: string | null
  display_name?: string
  avatar_url?: string | null
  /** "Já temos": ocupado por alguém da call de quem publicou, sem nome. */
  placeholder: boolean
}

export interface MatchView {
  id: string
  kind: MatchKind
  server: ServerRef
  /** Duelo: o servidor que aceitou (nulo até alguém aceitar). */
  challenger: ServerRef | null
  channel_id: string
  channel_name: string
  created_by: string
  game: string
  note: string
  starts_at: string
  team_size: number
  status: 'open' | 'cancelled' | 'ended'
  seats: SeatView[]
}

export interface PublishInput {
  kind: MatchKind
  server_id: string
  channel_id: string
  game: string
  note: string
  starts_at: string
  team_size: number
  filled: number
}

export function listMatches(tab: MatchTab): Promise<MatchView[]> {
  return request<MatchView[]>(`/salinhas?kind=${tab}`)
}

export function getMatch(id: string): Promise<MatchView> {
  return request<MatchView>(`/salinhas/${id}`)
}

export function publishMatch(input: PublishInput): Promise<MatchView> {
  return request<MatchView>('/salinhas', { method: 'POST', body: JSON.stringify(input) })
}

export function cancelMatch(id: string): Promise<void> {
  return request<void>(`/salinhas/${id}`, { method: 'DELETE' })
}

export function claimSeat(id: string, side?: Side): Promise<MatchView> {
  return request<MatchView>(`/salinhas/${id}/seats`, { method: 'POST', body: JSON.stringify(side ? { side } : {}) })
}

export function releaseSeat(id: string): Promise<void> {
  return request<void>(`/salinhas/${id}/seats/me`, { method: 'DELETE' })
}

export function acceptChallenge(id: string, serverId: string): Promise<MatchView> {
  return request<MatchView>(`/salinhas/${id}/challenge`, { method: 'POST', body: JSON.stringify({ server_id: serverId }) })
}

export function undoChallenge(id: string): Promise<void> {
  return request<void>(`/salinhas/${id}/challenge`, { method: 'DELETE' })
}

export function fetchOptIn(serverId: string): Promise<{ enabled: boolean }> {
  return request<{ enabled: boolean }>(`/servers/${serverId}/salinhas-em-jogo`)
}

export function saveOptIn(serverId: string, enabled: boolean): Promise<{ enabled: boolean }> {
  return request<{ enabled: boolean }>(`/servers/${serverId}/salinhas-em-jogo`, {
    method: 'PUT',
    body: JSON.stringify({ enabled })
  })
}
