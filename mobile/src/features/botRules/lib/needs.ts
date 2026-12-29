// Cópia do desktop (frontend/src/renderer/src/features/botRules/lib/needs.ts): mantenha os dois iguais.
import { Perm, combine, has, hasAny } from '../../servers/lib/permissions'
import type { BotRule, RuleAction } from '../api/rules'
import { joinWords } from './phrase'
import type { Places } from './places'

// O que falta para as regras funcionarem no servidor escolhido. O servidor também
// marca a regra que falhou; aqui a pessoa resolve antes, com um toque.

export type NeedId = 'reads' | 'permissions' | 'order'

export interface Need {
  id: NeedId
  text: string
  /** O que o botão faz. */
  fix: string
}

export interface BotAccess {
  /** O que o bot pede: vale para quem o instalar. */
  asks: { reads: boolean; permissions: number }
  /** O que ele tem no servidor escolhido; null se não está lá. */
  has: { reads: boolean; permissions: number } | null
}

const ROLE_ACTIONS = new Set<RuleAction['type']>(['add_role', 'remove_role', 'toggle_role'])

const TICKET_ACTIONS = new Set<RuleAction['type']>(['open_ticket', 'close_ticket'])

const NEEDED: [bit: number, label: string, when: (a: RuleAction) => boolean][] = [
  [Perm.VIEW_CHANNEL, 'Ver canais', (a) => a.type === 'open_ticket'],
  [Perm.MANAGE_CHANNELS, 'Gerenciar canais', (a) => TICKET_ACTIONS.has(a.type)],
  [Perm.MANAGE_ROLES, 'Gerenciar cargos', (a) => ROLE_ACTIONS.has(a.type) || a.type === 'open_ticket'],
  [Perm.MANAGE_MESSAGES, 'Gerenciar mensagens', (a) => a.type === 'delete_message'],
  [Perm.ADD_REACTIONS, 'Adicionar reações', (a) => a.type === 'react'],
  [Perm.SEND_MESSAGES, 'Enviar mensagens', (a) => ['reply', 'send_message', 'random_reply', 'open_ticket'].includes(a.type)]
]

/** As permissões que estas regras usam, num número só. */
export function neededPermissions(rules: BotRule[]): number {
  const actions = rules.filter((r) => r.enabled).flatMap((r) => r.actions)
  return combine(...NEEDED.filter(([, , when]) => actions.some(when)).map(([bit]) => bit))
}

const covers = (perms: number, bit: number): boolean => hasAny(perms, combine(bit, Perm.ADMINISTRATOR))

const isIn = (places: Places | null): string => (places ? ` em ${places.serverName}` : '')

function permissionNeed(rules: BotRule[], access: BotAccess, places: Places | null): Need | null {
  const wanted = neededPermissions(rules)
  const lacks = NEEDED.filter(
    ([bit]) => has(wanted, bit) && !(covers(access.asks.permissions, bit) && covers(access.has?.permissions ?? bit, bit))
  )
  if (lacks.length === 0) return null
  const names = joinWords(lacks.map(([, label]) => label))
  const [verb, fix] = lacks.length === 1 ? ['Falta ao bot a permissão', 'Dar a permissão'] : ['Faltam ao bot as permissões', 'Dar as permissões']
  return { id: 'permissions', text: `${verb} ${names}${isIn(places)}.`, fix }
}

function readsNeed(rules: BotRule[], access: BotAccess, places: Places | null): Need | null {
  const listens = rules.some((r) => r.enabled && r.trigger.type === 'message')
  if (!listens || (access.asks.reads && (access.has?.reads ?? true))) return null
  return {
    id: 'reads',
    text: `Para reagir ao que as pessoas escrevem, o bot precisa ler todas as mensagens dos canais que ele enxerga${isIn(places)}.`,
    fix: 'Deixar ler as mensagens'
  }
}

/** Os cargos que as regras dão e que ficam acima do cargo do bot. */
export function rolesAboveBot(rules: BotRule[], places: Places | null): Places['roles'] {
  if (!places?.botRole) return []
  const used = new Set(rules.filter((r) => r.enabled).flatMap((r) => r.actions.map((a) => a.role_id)))
  return places.roles.filter((r) => used.has(r.id) && r.position > places.botRole!.position)
}

function orderNeed(rules: BotRule[], places: Places | null): Need | null {
  const above = rolesAboveBot(rules, places)
  if (above.length === 0) return null
  return {
    id: 'order',
    text: `O cargo ${above[0].name} está acima do cargo do bot, e ele só dá cargos que ficam abaixo do dele.`,
    fix: 'Subir o cargo do bot'
  }
}

export function needsOf(rules: BotRule[], access: BotAccess, places: Places | null): Need[] {
  return [readsNeed(rules, access, places), permissionNeed(rules, access, places), orderNeed(rules, places)].filter(
    (n): n is Need => n !== null
  )
}

/** A ordem dos cargos com o do bot logo acima dos que ele precisa dar. */
export function raisedOrder(rules: BotRule[], places: Places): string[] {
  const bot = places.botRole?.id
  const above = new Set(rolesAboveBot(rules, places).map((r) => r.id))
  const rest = places.roleOrder.filter((id) => id !== bot)
  const at = rest.findIndex((id) => above.has(id))
  if (!bot || at < 0) return places.roleOrder
  return [...rest.slice(0, at), bot, ...rest.slice(at)]
}
