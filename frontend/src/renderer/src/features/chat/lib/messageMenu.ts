/**
 * Barra de ações da mensagem (como no Discord): as reações rápidas, os itens
 * do menu "Mais" conforme o que a pessoa pode fazer e onde o menu abre sem
 * sair da tela.
 */
import { QUICK_EMOTES } from './emotes'

/** Quantas reações rápidas a barra mostra. */
export const QUICK_REACTION_COUNT = 3

/**
 * Reações rápidas da barra. Ainda não guardamos as mais usadas/recentes,
 * então são as primeiras das reações rápidas de sempre.
 */
export function quickReactions(
  base: readonly string[] = QUICK_EMOTES,
  count = QUICK_REACTION_COUNT
): string[] {
  return [...new Set(base)].slice(0, count)
}

export type MessageMenuAction =
  | 'react'
  | 'superReact'
  | 'edit'
  | 'reply'
  | 'forward'
  | 'create-topic'
  | 'open-topic'
  | 'pin'
  | 'unpin'
  | 'favorite'
  | 'unfavorite'
  | 'remind'
  | 'copy'
  | 'delete'
  | 'report'

export interface MessageMenuItem {
  action: MessageMenuAction
  label: string
  /** Ação destrutiva: em vermelho. */
  danger?: boolean
}

export interface MessageMenuInput {
  canReact: boolean
  /** Aqui dá para mandar super reação (precisa de canReact). */
  canSuperReact?: boolean
  /** Minha mensagem, editável e fora da edição. */
  canEdit: boolean
  /** Dá para encaminhar (features/chat/lib/forward). */
  canForward?: boolean
  /** O tópico da mensagem: abrir o que ela tem ou criar um (features/topics). */
  topic?: 'open' | 'create'
  canPin: boolean
  isPinned: boolean
  /** Pode entrar na lista pessoal de favoritas (mensagem já enviada). */
  canFavorite?: boolean
  isFavorite?: boolean
  /** Dá para pedir lembrete (mensagem já enviada). */
  canRemind?: boolean
  hasReminder?: boolean
  /** Tem texto para copiar. */
  canCopy: boolean
  canDelete: boolean
  deleteLabel: string
  canReport?: boolean
}

/** Guardar a mensagem: fixar no canal, favoritar, lembrar e copiar. */
function keepItems(input: MessageMenuInput): (MessageMenuItem | false)[] {
  const pin: MessageMenuItem = input.isPinned
    ? { action: 'unpin', label: 'Desafixar mensagem' }
    : { action: 'pin', label: 'Fixar mensagem' }
  const favorite: MessageMenuItem = input.isFavorite
    ? { action: 'unfavorite', label: 'Remover das favoritas' }
    : { action: 'favorite', label: 'Favoritar' }
  const remind: MessageMenuItem = {
    action: 'remind',
    label: input.hasReminder ? 'Mudar lembrete' : 'Me lembrar'
  }
  return [
    input.canPin && pin,
    Boolean(input.canFavorite) && favorite,
    Boolean(input.canRemind) && remind,
    input.canCopy && { action: 'copy', label: 'Copiar texto' }
  ]
}

/**
 * Itens do "Mais", em grupos separados por divisória como no Discord: reagir,
 * editar, responder, encaminhar e tópico; fixar, favoritar, lembrar e copiar; excluir por último, em vermelho. Só
 * entram as ações que já existem e que a pessoa pode fazer; grupo vazio some.
 */
export function messageMenuGroups(input: MessageMenuInput): MessageMenuItem[][] {
  const topic: MessageMenuItem =
    input.topic === 'open'
      ? { action: 'open-topic', label: 'Ver tópico' }
      : { action: 'create-topic', label: 'Criar tópico' }
  const groups: (MessageMenuItem | false)[][] = [
    [
      input.canReact && { action: 'react', label: 'Adicionar reação' },
      input.canReact &&
        Boolean(input.canSuperReact) && { action: 'superReact', label: 'Adicionar super reação' },
      input.canEdit && { action: 'edit', label: 'Editar mensagem' },
      { action: 'reply', label: 'Responder' },
      Boolean(input.canForward) && { action: 'forward', label: 'Encaminhar' },
      input.topic !== undefined && topic
    ],
    keepItems(input),
    [
      input.canDelete && { action: 'delete', label: input.deleteLabel, danger: true },
      Boolean(input.canReport) && {
        action: 'report',
        label: 'Denunciar mensagem',
        danger: true
      }
    ]
  ]
  return groups
    .map((group) => group.filter((item): item is MessageMenuItem => item !== false))
    .filter((group) => group.length > 0)
}

/** A ordem dos atalhos da barra completa (Shift apertado), como no Discord. */
const SHIFT_ORDER: readonly MessageMenuAction[] = [
  'copy',
  'favorite',
  'unfavorite',
  'pin',
  'unpin',
  'reply',
  'react',
  'edit',
  'forward',
  'delete'
]

/**
 * Os atalhos da barra completa: os mesmos itens do "Mais" (e as mesmas permissões),
 * lado a lado. O que é raro (tópico, lembrete, denúncia) continua só no menu.
 */
export function shiftActions(groups: MessageMenuItem[][]): MessageMenuItem[] {
  const items = groups.flat()
  return SHIFT_ORDER.flatMap((action) => items.filter((item) => item.action === action))
}
