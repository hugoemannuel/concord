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
  points: number
  earned_today: number
  daily_cap: number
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

/** Ativos e encerrados nos últimos minutos da call. */
export async function fetchPalpites(callId: string): Promise<Palpite[]> {
  const res = await request<{ palpites: Palpite[] | null }>(`/calls/${id(callId)}/palpites`)
  return res.palpites ?? []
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
