// Cópia do desktop (frontend/src/renderer/src/features/botRules/lib/draft.ts): mantenha os dois iguais
// (os ids saem do newUuid: o Hermes não garante crypto.getRandomValues).
import { newUuid } from '../../../shared/lib/uuid'
import type { ActionType, BotRule, RuleAction, Trigger, TriggerType } from '../api/rules'
import { actionsFor, hasConditions } from './catalog'
import type { Places } from './places'
import { orphanButtons } from './phrase'

// Montar e mudar uma regra no editor.

export const MAX_RULES = 50

export const NO_CONDITIONS = { channel_ids: [], role_ids: [], cooldown_seconds: 0 }

const OWN_ID = 'botao-'

/** O id foi inventado pelo app (o de uma IA costuma dizer o que o botão faz). */
export const isOwnButtonId = (id: string): boolean => id.startsWith(OWN_ID)

/** Um custom_id que não se repete; a pessoa nunca o vê. */
export function newButtonId(): string {
  return `${OWN_ID}${newUuid().replaceAll('-', '').slice(0, 12)}`
}

// design-allow: emoji sugerido para a reação (conteúdo)
const SUGGESTED_EMOJI = '👍'

const NEW_TRIGGER: Record<TriggerType, Trigger> = {
  command: { type: 'command', name: '', description: '' },
  message: { type: 'message', match: 'contains', text: '' },
  mention: { type: 'mention' },
  member_join: { type: 'member_join' },
  member_leave: { type: 'member_leave' },
  reaction: { type: 'reaction', emoji: SUGGESTED_EMOJI },
  button: { type: 'button', custom_id: '' },
  schedule: { type: 'schedule', daily_at: '09:00' }
}

/** Gatilho em branco; o de botão já aponta para um que ainda não faz nada. */
export function newTrigger(type: TriggerType, rules: BotRule[] = []): Trigger {
  if (type !== 'button') return { ...NEW_TRIGGER[type] }
  return { type, custom_id: orphanButtons(rules)[0]?.custom_id ?? '' }
}

const ROLE_ACTIONS: ActionType[] = ['add_role', 'remove_role', 'toggle_role']

export function newAction(type: ActionType, places: Places | null): RuleAction {
  if (type === 'send_message') return { type, channel_id: places?.channels[0]?.id ?? '', content: '' }
  if (ROLE_ACTIONS.includes(type)) return { type, role_id: places?.roles[0]?.id ?? '' }
  if (type === 'random_reply') return { type, options: ['', ''] }
  if (type === 'react') return { type, emoji: SUGGESTED_EMOJI }
  return type === 'delete_message' || type === 'close_ticket' ? { type } : { type, content: '' }
}

export function newRule(trigger: Trigger, action: RuleAction): BotRule {
  return { name: '', enabled: true, trigger, conditions: { ...NO_CONDITIONS }, actions: [action] }
}

/** Trocar o gatilho tira o que não cabe nele. */
export function withTrigger(rule: BotRule, trigger: Trigger): BotRule {
  const kept: RuleAction[] = []
  for (const action of rule.actions) {
    const fits = actionsFor(trigger.type, kept.map((a) => a.type)).some((a) => a.type === action.type)
    if (fits) kept.push(trigger.type === 'command' || trigger.type === 'button' ? action : { ...action, ephemeral: undefined })
  }
  const conditions = hasConditions(trigger.type)
    ? rule.conditions
    : { ...NO_CONDITIONS, cooldown_seconds: rule.conditions.cooldown_seconds }
  return { ...rule, trigger, conditions, actions: kept }
}

/** Um UUID para a regra nova: salvar de novo (a resposta se perdeu) não a duplica. */
export const newRuleId = (): string => newUuid()

/** As regras com estas trocadas ou no fim. */
export const putRules = (rules: BotRule[], incoming: BotRule[]): BotRule[] =>
  incoming.reduce((list, r) => putRule(list, r).rules, rules)

/** A lista com esta regra trocada (pelo id) ou no fim, e em que lugar ela ficou. */
export function putRule(rules: BotRule[], rule: BotRule): { rules: BotRule[]; index: number } {
  const at = rule.id ? rules.findIndex((r) => r.id === rule.id) : -1
  if (at < 0) return { rules: [...rules, rule], index: rules.length }
  return { rules: rules.map((r, i) => (i === at ? rule : r)), index: at }
}

/** Um nome de comando que nenhuma regra usa: "regras", "regras2"... */
export function freeCommand(rules: BotRule[], name: string): string {
  const used = new Set(rules.map((r) => r.trigger.name))
  let candidate = name
  for (let n = 2; used.has(candidate); n++) candidate = `${name}${n}`
  return candidate
}

/** O que a pessoa digita vira um nome de comando válido. */
export const commandName = (text: string): string =>
  text
    .toLowerCase()
    .replace(/^\/+/, '')
    .replace(/\s+/g, '-')
    .replace(/[^-_\p{L}\p{M}\p{N}]/gu, '')
    .slice(0, 32)

/** Uma cópia para mudar. Comando e botão são um por regra: a pessoa escolhe outro. (No desktop fica no RuleList.) */
export function copyOf(rule: BotRule): BotRule {
  const trigger = { ...rule.trigger }
  if (trigger.type === 'command') trigger.name = ''
  if (trigger.type === 'button') trigger.custom_id = ''
  return { ...rule, id: undefined, status: null, name: '', trigger }
}
