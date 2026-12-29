// Cópia do desktop (frontend/src/renderer/src/features/botRules/api/rules.ts): mantenha os dois iguais.
import { request } from '../../../shared/api/client'
import type { CommandOption } from '../../botMessages/lib/types'

// As regras do bot sem código (backend/internal/botrules). Os nomes dos tipos são
// os do contrato: é o mesmo JSON que uma IA escreve.

export type TriggerType =
  | 'command'
  | 'message'
  | 'mention'
  | 'member_join'
  | 'member_leave'
  | 'reaction'
  | 'button'
  | 'schedule'

export type MatchKind = 'contains' | 'equals' | 'starts_with'

export interface Trigger {
  type: TriggerType
  name?: string
  description?: string
  options?: CommandOption[]
  match?: MatchKind
  text?: string
  emoji?: string
  message_id?: string
  custom_id?: string
  every_minutes?: number
  /** "HH:MM", horário de Brasília. */
  daily_at?: string
  /** 0 = domingo a 6 = sábado; ausente = todo dia. */
  weekdays?: number[]
}

export type ActionType =
  | 'reply'
  | 'send_message'
  | 'dm'
  | 'react'
  | 'add_role'
  | 'remove_role'
  | 'toggle_role'
  | 'delete_message'
  | 'random_reply'
  | 'open_ticket'
  | 'close_ticket'

export interface RuleEmbed {
  title?: string
  description?: string
  url?: string
  color?: number | string | null
  timestamp?: string
  author?: { name: string; url?: string; icon_url?: string }
  footer?: { text: string; icon_url?: string }
  image?: { url: string }
  thumbnail?: { url: string }
  fields?: { name: string; value: string; inline?: boolean }[]
}

export interface RuleButton {
  type: 2
  /** 1 azul, 2 cinza, 3 verde, 4 vermelho, 5 link. */
  style: 1 | 2 | 3 | 4 | 5
  label?: string
  emoji?: string
  custom_id?: string
  url?: string
  disabled?: boolean
}

export interface RuleRow {
  type: 1
  components: RuleButton[]
}

export interface RuleAction {
  type: ActionType
  channel_id?: string
  content?: string
  embeds?: RuleEmbed[]
  components?: RuleRow[]
  /** Só quem usou vê. */
  ephemeral?: boolean
  emoji?: string
  role_id?: string
  options?: string[]
  /** Quem atende o ticket; vazio = quem modera o servidor. */
  role_ids?: string[]
}

export interface RuleConditions {
  channel_ids: string[]
  role_ids: string[]
  /** Só quem tem Gerenciar servidor. */
  managers_only?: boolean
  cooldown_seconds: number
}

export interface RuleStatus {
  last_run_at: string | null
  last_error: string | null
  last_error_at: string | null
}

export interface BotRule {
  /** Ausente: ainda não foi salva. */
  id?: string
  name: string
  enabled: boolean
  trigger: Trigger
  conditions: RuleConditions
  actions: RuleAction[]
  status?: RuleStatus | null
}

/** Um campo que não serve: `rules[0].actions[1].content` e o que corrigir. */
export interface RuleProblem {
  path: string
  message: string
}

export interface RuleReport {
  valid: boolean
  errors: RuleProblem[]
  warnings: RuleProblem[]
}

export interface TryResult {
  action: ActionType
  status: 'ok' | 'failed' | 'skipped'
  detail?: string
}

const path = (botId: string): string => `/bots/${encodeURIComponent(botId)}/rules`
const json = (method: string, body: unknown): RequestInit => ({ method, body: JSON.stringify(body) })

export async function getRules(botId: string): Promise<BotRule[]> {
  return (await request<{ rules: BotRule[] }>(path(botId))).rules
}

/** Troca a lista inteira. */
export async function saveRules(botId: string, rules: BotRule[]): Promise<BotRule[]> {
  return (await request<{ rules: BotRule[] }>(path(botId), json('PUT', { rules }))).rules
}

/** Confere sem salvar. `rules` pode ser o que uma IA escreveu. */
export function validateRules(botId: string, rules: unknown): Promise<RuleReport> {
  return request<RuleReport>(`${path(botId)}/validate`, json('POST', { rules }))
}

/** Faz as ações de verdade, como se quem testa tivesse disparado a regra. */
export async function tryRule(botId: string, rule: BotRule, serverId: string, channelId: string): Promise<TryResult[]> {
  const body = { rule, server_id: serverId, channel_id: channelId }
  return (await request<{ results: TryResult[] }>(`${path(botId)}/test`, json('POST', body))).results
}

/** O esquema JSON das regras, para ir junto no pedido à IA. */
export function getRulesSchema(): Promise<unknown> {
  return request<unknown>('/bots/rules/schema')
}
