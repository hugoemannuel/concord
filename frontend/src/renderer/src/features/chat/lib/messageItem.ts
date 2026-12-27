/**
 * O que uma linha de mensagem do chat (MessageItem) mostra, derivado da
 * mensagem: nome provisório do autor, aviso de figurinha, classes da linha e
 * quais ações da barra valem para quem está vendo.
 */
import type { Message } from '../api/messages'
import { hasRichContent } from '../../botMessages/lib/richMessage'
import { isBotUser } from '../../music/lib/bots'
import { canEditMessage } from './messageEdit'

interface Me {
  id: string
  display_name?: string | null
}

/** Nome do autor antes do perfil chegar: o da mensagem, o meu (se for minha) ou "Desconhecido". */
export function authorFallbackName(message: Message, me: Me | null | undefined): string {
  const author = message.author
  const mine = message.author_id === me?.id
  return (
    author?.display_name ?? author?.username ?? (mine ? me?.display_name : null) ?? 'Desconhecido'
  )
}

/** Tem referência de resposta (mesmo que a original tenha sido apagada). */
export function hasReplyReference(message: Message): boolean {
  return Boolean(message.reply_to_id || message.reply_to)
}

/**
 * Sem a figurinha carregada: aviso de "Figurinha indisponível" (figurinha
 * apagada, ou mensagem sem nada para mostrar).
 */
export function stickerUnavailable(message: Message): boolean {
  if (message.sticker) return false
  return Boolean(
    message.sticker_id ||
    (!message.content &&
      !message.gif_url &&
      !message.attachments?.length &&
      !message.poll &&
      !message.view_once &&
      !hasRichContent(message) &&
      !message.system_kind)
  )
}

/** Classes da linha: espaço (agrupada ou não), destaque de menção e pulso do pulo. */
export function messageRowClass(
  compact: boolean,
  mentionsMe: boolean,
  highlighted: boolean
): string {
  const spacing = compact ? 'py-0.5' : 'py-1.5'
  const mention = mentionsMe
    ? 'border-l-2 border-warning bg-warning/10 hover:bg-warning/15'
    : 'hover:bg-fg/[0.03]'
  const jump = highlighted ? 'msg-jump-highlight' : ''
  return `group relative flex flex-col gap-1 rounded-md px-4 transition-colors ${spacing} ${mention} ${jump}`
}

export interface MessageBarInput {
  message: Message
  meId: string | null | undefined
  isEditing: boolean
  /** Em canais de sistema (#avisos e #musica) nada pode ser excluído. */
  canDelete: boolean
  /** MANAGE_MESSAGES: apaga mensagem dos outros. */
  canModerate: boolean
}

export interface MessageBarHandlers {
  onCopy: () => void
  onStartEdit: () => void
  onDelete: () => void
  onReport?: () => void
}

export interface MessageBarActions {
  onCopy?: () => void
  onEdit?: () => void
  onDelete?: () => void
  onReport?: () => void
  deleteTitle: string
}

/** Só mensagens comuns de outras pessoas podem ser denunciadas (não próprias, bots ou sistema). */
export function canReportMessage(message: Message, meId: string | null | undefined): boolean {
  if (!meId || message.author_id === meId) return false
  if (message.system_kind || isBotUser(message.author_id)) return false
  return true
}

/**
 * Ações de texto/edição/exclusão da barra: cada handler só vai quando a ação
 * vale (copiar sem texto, editar de outro autor, excluir sem permissão ficam
 * de fora).
 */
export function messageBarActions(
  input: MessageBarInput,
  handlers: MessageBarHandlers
): MessageBarActions {
  const { message, meId } = input
  const isMine = message.author_id === meId
  const canEdit = canEditMessage(message, meId) && !input.isEditing
  const canDelete = input.canDelete && (isMine || input.canModerate)
  return {
    onCopy: message.content ? handlers.onCopy : undefined,
    onEdit: canEdit ? handlers.onStartEdit : undefined,
    onDelete: canDelete ? handlers.onDelete : undefined,
    onReport: canReportMessage(message, meId) ? handlers.onReport : undefined,
    deleteTitle: isMine ? 'Excluir mensagem' : 'Excluir mensagem (moderação)'
  }
}

/** O item de tópico do "Mais": ver o que a mensagem tem ou, com permissão, criar. */
export function topicEntry(
  message: Pick<Message, 'topic'>,
  canCreate: boolean | undefined,
  onOpen: (() => void) | undefined
): { exists: boolean; onOpen: () => void } | undefined {
  const exists = Boolean(message.topic)
  return onOpen && (exists || canCreate) ? { exists, onOpen } : undefined
}
