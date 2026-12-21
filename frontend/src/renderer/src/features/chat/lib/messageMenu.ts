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
  | 'pin'
  | 'unpin'
  | 'favorite'
  | 'unfavorite'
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
  canPin: boolean
  isPinned: boolean
  /** Pode entrar na lista pessoal de favoritas (mensagem já enviada). */
  canFavorite?: boolean
  isFavorite?: boolean
  /** Tem texto para copiar. */
  canCopy: boolean
  canDelete: boolean
  deleteLabel: string
  canReport?: boolean
}

/**
 * Itens do "Mais", em grupos separados por divisória como no Discord: reagir,
 * editar, responder e encaminhar; fixar, favoritar e copiar; excluir por último, em vermelho. Só
 * entram as ações que já existem e que a pessoa pode fazer; grupo vazio some.
 */
export function messageMenuGroups(input: MessageMenuInput): MessageMenuItem[][] {
  const pin: MessageMenuItem = input.isPinned
    ? { action: 'unpin', label: 'Desafixar mensagem' }
    : { action: 'pin', label: 'Fixar mensagem' }
  const favorite: MessageMenuItem = input.isFavorite
    ? { action: 'unfavorite', label: 'Remover das favoritas' }
    : { action: 'favorite', label: 'Favoritar' }
  const groups: (MessageMenuItem | false)[][] = [
    [
      input.canReact && { action: 'react', label: 'Adicionar reação' },
      input.canReact &&
        Boolean(input.canSuperReact) && { action: 'superReact', label: 'Adicionar super reação' },
      input.canEdit && { action: 'edit', label: 'Editar mensagem' },
      { action: 'reply', label: 'Responder' },
      Boolean(input.canForward) && { action: 'forward', label: 'Encaminhar' }
    ],
    [
      input.canPin && pin,
      Boolean(input.canFavorite) && favorite,
      input.canCopy && { action: 'copy', label: 'Copiar texto' }
    ],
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
