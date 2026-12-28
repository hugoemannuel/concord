// Cópia do desktop (frontend/src/renderer/src/features/palpites/api/palpites.ts): mantenha os dois iguais.
import { request } from '../../../shared/api/client'

/**
 * Backend: internal/palpite (docs/adr/0081). Os pontos dos palpites são os
 * pontos comprados (R$ 1 = 1 ponto): um saldo só, guardado em centavos no
 * internal/creditos. Não valem dinheiro: não se sacam nem se passam adiante.
 */
export type PalpiteStatus = 'open' | 'locked' | 'resolved' | 'cancelled'
/**
 * Os modos com resultado automático: pela Riot, com a partida ao vivo (lol,
 * tft), ou pelo histórico do jogador, depois que a partida acaba (dota,
 * cs2).
 */
export type AutoMode = 'lol' | 'tft' | 'dota' | 'cs2'
/** manual (quem abriu ou transmite marca) ou automático. */
export type PalpiteMode = 'manual' | AutoMode
export type PalpiteOption = 'a' | 'b'

/** Motivo de não poder palpitar ("" = pode). */
export type PalpiteBlocked = '' | 'bot' | 'guest' | 'email'

export interface PalpiteAuto {
  /** A conta de onde vem o resultado (o nome ficou do LoL). */
  riot_id: string
  /** Por histórico (dota, cs2) não há in_game: aguarda até encerrar. */
  state: 'waiting' | 'in_game' | 'finished'
}

/**
 * A escolha de quem está no lado mais pesado de um 1 contra 1: aceitar a
 * diferença (keep, o padrão) ou retirar o excedente (withdraw).
 */
export type PalpiteExcess = 'withdraw' | 'keep'

/**
 * O palpite da própria pessoa. `points` é o que está no palpite agora (depois
 * da trava, o que ficou); `payout` só depois de resolvido ou cancelado. Os
 * campos opcionais vêm do servidor com o excedente: `staked` é o que ela pôs;
 * `kept`/`returned`, depois da trava, o que ficou e o que voltou.
 */
export interface MyBet {
  option: PalpiteOption
  points: number
  payout: number
  staked?: number
  excess?: PalpiteExcess
  kept?: number
  returned?: number
}

/**
 * Pedido de cancelamento pendente (palpite travado): quem pediu, quantos do
 * outro lado já aceitaram e quantos precisam. `mine` só na resposta para a
 * própria pessoa (o aviso da sala vem sem).
 */
export interface CancelRequest {
  by: string
  accepted: number
  needed: number
  mine?: 'requested' | 'pending' | 'accepted' | 'none'
}

/** O último pedido foi recusado; `retry_at`, quando dá para pedir de novo. */
export interface CancelRefused {
  by: string
  retry_at: string
}

/** Uma aposta sem dono (para refazer a conta do excesso no app). */
export interface PoolStake {
  option: PalpiteOption
  points: number
  excess: PalpiteExcess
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
  /** Totais se travasse agora (depois da trava, os totais). */
  projected_a?: number
  projected_b?: number
  /** As apostas sem dono. */
  stakes?: PoolStake[]
  cancel_request?: CancelRequest | null
  cancel_refused?: CancelRefused | null
}

export interface PointsView {
  /** A pessoa vê os palpites (false fora da prévia do time). */
  enabled: boolean
  /** Os pontos inteiros (floor do saldo; o que apps antigos leem). */
  points: number
  /** O saldo exato em centavos (pode ter fração e ser negativo); ausente em servidor antigo. */
  balance_cents?: number
  min_stake: number
  /** Número de compatibilidade: o app não usa (não há máximo por palpite). */
  max_stake: number
  /** true: sem máximo por palpite (ausente em servidor antigo). */
  no_max_stake?: boolean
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
  /** O mesmo para o modo TFT (vazio com ele desligado; servidor antigo não manda). */
  tft_sharers: string[]
  /** O mesmo para o modo Dota 2, pela conta do Dota (servidor antigo não manda). */
  dota_sharers: string[]
  /** O mesmo para o modo CS2, pela conta da FACEIT (servidor antigo não manda). */
  cs2_sharers: string[]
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
    tft_sharers: res?.tft_sharers ?? [],
    dota_sharers: res?.dota_sharers ?? [],
    cs2_sharers: res?.cs2_sharers ?? [],
    can_moderate: res?.can_moderate === true
  }
}

export function openPalpite(callId: string, input: OpenInput): Promise<Palpite> {
  return post<Palpite>(`/calls/${id(callId)}/palpites`, input)
}

/** A escolha do excesso não vai no palpite: nasce aceitando e só muda em setPalpiteExcess. */
export function stakePalpite(
  palpiteId: string,
  option: PalpiteOption,
  points: number
): Promise<Palpite> {
  return post<Palpite>(`/palpites/${id(palpiteId)}/apostas`, { option, points })
}

/** Troca a escolha do excesso (só enquanto os palpites estão abertos). */
export function setPalpiteExcess(palpiteId: string, excess: PalpiteExcess): Promise<Palpite> {
  return post<Palpite>(`/palpites/${id(palpiteId)}/excedente`, { excess })
}

export function lockPalpite(palpiteId: string): Promise<Palpite> {
  return post<Palpite>(`/palpites/${id(palpiteId)}/travar`)
}

export function resolvePalpite(palpiteId: string, winner: PalpiteOption): Promise<Palpite> {
  return post<Palpite>(`/palpites/${id(palpiteId)}/resolver`, { winner })
}

/** Quem foi perguntado aceita o pedido de cancelamento. */
export function acceptCancel(palpiteId: string): Promise<Palpite> {
  return post<Palpite>(`/palpites/${id(palpiteId)}/cancelar/aceitar`)
}

/** Quem foi perguntado recusa o pedido de cancelamento. */
export function refuseCancel(palpiteId: string): Promise<Palpite> {
  return post<Palpite>(`/palpites/${id(palpiteId)}/cancelar/recusar`)
}

/** Cancela direto quando pode; travado, sem poder, vira o pedido ao outro lado. */
export function cancelPalpite(palpiteId: string): Promise<Palpite> {
  return post<Palpite>(`/palpites/${id(palpiteId)}/cancelar`)
}
