import { request } from '../../../shared/api/client'

/**
 * Backend: internal/palpite (docs/adr/0081). Pontos de palpite não valem
 * dinheiro e não têm ligação nenhuma com os créditos.
 */
export type PalpiteStatus = 'open' | 'locked' | 'resolved' | 'cancelled'
export type PalpiteMode = 'manual' | 'lol'
export type PalpiteOption = 'a' | 'b'

/** Motivo de não poder palpitar ("" = pode). */
export type PalpiteBlocked = '' | 'bot' | 'guest' | 'email'

export interface PalpiteAuto {
  riot_id: string
  state: 'waiting' | 'in_game' | 'finished'
}

/** O palpite da própria pessoa; `payout` só depois de resolvido ou cancelado. */
export interface MyBet {
  option: PalpiteOption
  points: number
  payout: number
}

export interface Palpite {
  id: string
  call_id: string
  sharer_id: string
  opener_id: string
  question: string
  option_a: string
  option_b: string
  mode: PalpiteMode
  status: PalpiteStatus
  winner: '' | PalpiteOption
  closes_at: string
  created_at: string
  total_a: number
  total_b: number
  count_a: number
  count_b: number
  auto: PalpiteAuto | null
  my: MyBet | null
}

export interface PointsView {
  /** A pessoa vê os palpites (false fora da prévia do time). */
  enabled: boolean
  points: number
  min_stake: number
  max_stake: number
  /** Janelas aceitas, em segundos. */
  windows: number[]
  can_play: boolean
  blocked: PalpiteBlocked
}

export interface OpenInput {
  sharer_id: string
  question: string
  option_a: string
  option_b: string
  mode: PalpiteMode
  window_seconds: number
}

export const PALPITE_UPDATE = 'palpite:update'
export const PALPITE_POINTS = 'palpite:pontos'

const post = <T>(path: string, body?: unknown): Promise<T> =>
  request<T>(path, {
    method: 'POST',
    ...(body === undefined ? {} : { body: JSON.stringify(body) })
  })

const id = encodeURIComponent

/** Saldo e limites; a primeira chamada de conta real dá os pontos iniciais. */
export function fetchPoints(): Promise<PointsView> {
  return request<PointsView>('/palpites/pontos')
}

/** GET /calls/:id/palpites. */
export interface PalpiteList {
  /** A pessoa vê os palpites (false fora da prévia do time: lista vazia). */
  enabled: boolean
  palpites: Palpite[]
  /** Quem transmite na call com conta da Riot vinculada (só essas lives têm o modo LoL). */
  lol_sharers: string[]
  /** Quem pede modera a call (pode cancelar qualquer palpite dela). */
  can_moderate: boolean
}

/** Ativos e encerrados nos últimos minutos da call, com o que vale para a call. */
export async function fetchPalpites(callId: string): Promise<PalpiteList> {
  const res = await request<Partial<PalpiteList> | null>(`/calls/${id(callId)}/palpites`)
  return {
    enabled: res?.enabled === true,
    palpites: res?.palpites ?? [],
    lol_sharers: res?.lol_sharers ?? [],
    can_moderate: res?.can_moderate === true
  }
}

export function openPalpite(callId: string, input: OpenInput): Promise<Palpite> {
  return post<Palpite>(`/calls/${id(callId)}/palpites`, input)
}

export function stakePalpite(
  palpiteId: string,
  option: PalpiteOption,
  points: number
): Promise<Palpite> {
  return post<Palpite>(`/palpites/${id(palpiteId)}/apostas`, { option, points })
}

export function lockPalpite(palpiteId: string): Promise<Palpite> {
  return post<Palpite>(`/palpites/${id(palpiteId)}/travar`)
}

export function resolvePalpite(palpiteId: string, winner: PalpiteOption): Promise<Palpite> {
  return post<Palpite>(`/palpites/${id(palpiteId)}/resolver`, { winner })
}

export function cancelPalpite(palpiteId: string): Promise<Palpite> {
  return post<Palpite>(`/palpites/${id(palpiteId)}/cancelar`)
}
