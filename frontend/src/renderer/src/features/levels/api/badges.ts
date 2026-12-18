import { request } from '../../../shared/api/client'

/** mitico: acima de lendário, só nos exclusivos (Fundador e Top 10 do Nível 100). */
export type BadgeRarity = 'comum' | 'raro' | 'epico' | 'lendario' | 'mitico'

export type BadgeUnit =
  | 'seconds'
  | 'months'
  | 'messages'
  | 'reactions'
  | 'level'
  | 'people'
  | 'servers'
  | 'founder'
  | 'dev'
  | 'proposals'
  | 'vote'
  | 'songs'
  | 'sounds'
  | 'stickers'
  | 'gifts'
  | 'days'
  | 'votes'
  | 'birthday'
  | 'firsts'
  | 'friends'
  | 'bugs'
  | 'rank'
  | 'name_vote'
  | 'support_rank'

export interface BadgeTier {
  tier: number
  name: string
  threshold: number
  rarity: BadgeRarity
  unlocked_at?: string
}

/**
 * Uma categoria de badge já conquistada (backend: internal/badge): a API não
 * devolve categorias sem o tier 1. No perfil de outra pessoa não vêm
 * value/progress/próximo tier, e unlocked_at é só o dia ("2026-07-29").
 */
export interface Badge {
  category: string
  name: string
  description: string
  unit: BadgeUnit
  /** Só no próprio perfil (no Top 10, a posição vem para todos). */
  value?: number
  /** Tier atual (1 ou mais). */
  tier: number
  tier_name?: string
  rarity?: BadgeRarity
  unlocked_at?: string
  next_threshold?: number
  next_tier_name?: string
  /** Só na idade da conta: quando o próximo tier chega. */
  next_at?: string
  /** Do tier atual até o próximo, de 0 a 1. */
  progress?: number
  tiers: BadgeTier[]
}

/**
 * Sequência atual de dias (badge Sequência). A própria pessoa recebe também o
 * recorde e se hoje ainda não contou (at_risk); os outros, só o número atual.
 * Viva se usou hoje ou ontem. Ausente sem o badge (ou em servidor antigo).
 */
export interface BadgeStreak {
  current: number
  longest?: number
  at_risk?: boolean
}

export interface BadgesResponse {
  user_id: string
  /** true: a própria pessoa (visão completa). */
  self: boolean
  badges: Badge[]
  /**
   * Quantos badges a pessoa ainda não tem e ainda pode conseguir (sem dizer
   * quais). Servidor antigo não manda.
   */
  hidden_remaining?: number
  streak?: BadgeStreak
}

/** Evento badge:unlock (só para a própria pessoa). */
export interface BadgeUnlockEvent {
  user_id: string
  unlocks: {
    category: string
    name: string
    tier: number
    tier_name: string
    rarity: BadgeRarity
  }[]
}

export function fetchBadges(userId: string): Promise<BadgesResponse> {
  return request<BadgesResponse>(`/users/${encodeURIComponent(userId)}/badges`)
}
