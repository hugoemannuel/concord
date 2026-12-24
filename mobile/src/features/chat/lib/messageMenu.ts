import { shownContent } from '../../botMessages/lib/richMessage'
import { isSystemBot } from '../../music/lib/bots'
import type { Message } from '../api/messages'
import type { ChatPermissions } from './chatPermissions'
import { canForward } from './forwardDestinations'

// Cópia adaptada de features/chat/lib/messageMenu e messageEdit do desktop: os itens do menu da mensagem (no
// celular, a folha que sobe ao segurar o dedo), em grupos como no Discord, só com o que a pessoa pode fazer.

/** As reações rápidas do desktop (QUICK_EMOTES), em cima da folha. */
export const QUICK_REACTIONS = ['👍', '❤️', '😂', '🔥'] as const

export type MessageMenuAction =
  | 'react'
  | 'super-react'
  | 'edit'
  | 'reply'
  | 'forward'
  | 'pin'
  | 'unpin'
  | 'favorite'
  | 'unfavorite'
  | 'remind'
  | 'copy'
  | 'create-topic'
  | 'open-topic'
  | 'delete'
  | 'report'

export interface MessageMenuItem {
  action: MessageMenuAction
  label: string
  /** Ação destrutiva: em vermelho. */
  danger?: boolean
}

export interface MessageMenuContext {
  meId: string | undefined
  permissions: ChatPermissions
  isFavorite: boolean
  /** Já tem lembrete marcado. */
  hasReminder?: boolean
}

/** Só a própria mensagem comum: sistema, encaminhada (o texto é da original) e figurinha sem texto ficam de fora. */
export function canEditMessage(message: Message, meId: string | undefined): boolean {
  if (!meId || message.author_id !== meId || message.system_kind || message.forwarded_from) return false
  return !((message.sticker_id || message.sticker) && !message.content)
}

/** Pode excluir: a sua (fora dos canais de sistema) ou a dos outros com moderação. */
export function canDeleteMessage(message: Message, ctx: MessageMenuContext): boolean {
  return message.author_id === ctx.meId ? ctx.permissions.canDeleteOwn : ctx.permissions.canModerate
}

/** Pode denunciar: mensagem comum de outra pessoa ou de bot da comunidade (nunca própria, de sistema ou dos nossos bots). */
export function canReportMessage(message: Message, meId: string | undefined): boolean {
  if (!meId || message.author_id === meId || message.system_kind) return false
  return !isSystemBot(message.author_id) && !message.author_id.startsWith('bot-')
}

/** A mensagem que já abriu um tópico leva até ele; as outras (menos as de sistema) podem abrir um. */
function topicItem(message: Message, ctx: MessageMenuContext): MaybeItem {
  if (message.topic) return { action: 'open-topic', label: 'Abrir tópico' }
  return ctx.permissions.canCreateTopic && !message.system_kind && { action: 'create-topic', label: 'Criar tópico' }
}

type MaybeItem = MessageMenuItem | false

/** Reagir, editar, responder e encaminhar; fixar, favoritar, lembrar e copiar; excluir e denunciar por último, em vermelho. Grupo vazio some. */
export function messageMenuGroups(message: Message, ctx: MessageMenuContext): MessageMenuItem[][] {
  const mine = message.author_id === ctx.meId
  const pin: MessageMenuItem = message.pinned_at ? { action: 'unpin', label: 'Desafixar mensagem' } : { action: 'pin', label: 'Fixar mensagem' }
  const favorite: MessageMenuItem = ctx.isFavorite ? { action: 'unfavorite', label: 'Remover das favoritas' } : { action: 'favorite', label: 'Favoritar' }
  const remind: MessageMenuItem = { action: 'remind', label: ctx.hasReminder ? 'Mudar lembrete' : 'Me lembrar' }
  const groups: MaybeItem[][] = [
    [
      ctx.permissions.canReact && { action: 'react', label: 'Adicionar reação' },
      ctx.permissions.canReact && { action: 'super-react', label: 'Adicionar super reação' },
      canEditMessage(message, ctx.meId) && { action: 'edit', label: 'Editar mensagem' },
      { action: 'reply', label: 'Responder' },
      canForward(message) && { action: 'forward', label: 'Encaminhar' },
      topicItem(message, ctx)
    ],
    [ctx.permissions.canPin && pin, favorite, remind, Boolean(shownContent(message).trim()) && { action: 'copy', label: 'Copiar texto' }],
    [
      canDeleteMessage(message, ctx) && { action: 'delete', label: mine ? 'Excluir mensagem' : 'Excluir mensagem (moderação)', danger: true },
      canReportMessage(message, ctx.meId) && { action: 'report', label: 'Denunciar mensagem', danger: true }
    ]
  ]
  return groups.map((g) => g.filter((item): item is MessageMenuItem => item !== false)).filter((g) => g.length > 0)
}
