import type { MessageMenuAction } from './messageMenu'

/** O que a barra de ações recebe: cada ação só existe quando o handler dela vem. */
export interface MessageActionsBarProps {
  canReact: boolean
  onReact: (emoji: string) => void
  onTogglePicker: () => void
  /** Abre o seletor já para super reação; ausente = aqui só há a normal (Melhorias). */
  onToggleSuperPicker?: () => void
  onReply: () => void
  /** Abre o seletor de destino; ausente = a mensagem não pode ser encaminhada. */
  onForward?: () => void
  /** O tópico da mensagem: abre o que ela tem ou cria um; ausente = não dá. */
  topic?: { exists: boolean; onOpen: () => void }
  onCopy?: () => void
  onEdit?: () => void
  canPin?: boolean
  isPinned?: boolean
  onTogglePin?: () => void
  /** Na lista pessoal de favoritas. */
  isFavorite?: boolean
  onToggleFavorite?: () => void
  /** Já tem lembrete marcado. */
  hasReminder?: boolean
  onRemind?: () => void
  onDelete?: () => void
  /** Exclui sem perguntar (o atalho com o Shift apertado); ausente = o mesmo onDelete. */
  onDeleteNow?: () => void
  deleteTitle?: string
  onReport?: () => void
  /** Shift apertado: um atalho por ação no lugar das reações rápidas e do "Mais". */
  expanded?: boolean
  /** Menu "Mais" controlado por fora (a barra fica na tela enquanto ele está aberto). */
  menuOpen?: boolean
  onMenuOpenChange?: (open: boolean) => void
}

/** Roda o handler do item escolhido no "Mais". */
export function runMenuAction(action: MessageMenuAction, props: MessageActionsBarProps): void {
  const handlers: Record<MessageMenuAction, (() => void) | undefined> = {
    react: props.onTogglePicker,
    superReact: props.onToggleSuperPicker,
    edit: props.onEdit,
    reply: props.onReply,
    forward: props.onForward,
    'create-topic': props.topic?.onOpen,
    'open-topic': props.topic?.onOpen,
    pin: props.onTogglePin,
    unpin: props.onTogglePin,
    favorite: props.onToggleFavorite,
    unfavorite: props.onToggleFavorite,
    remind: props.onRemind,
    copy: props.onCopy,
    delete: props.onDelete,
    report: props.onReport
  }
  handlers[action]?.()
}

/** Os atalhos do Shift fazem o mesmo que o menu; só excluir não pergunta antes. */
export function runShiftAction(action: MessageMenuAction, props: MessageActionsBarProps): void {
  const onDelete = props.onDeleteNow ?? props.onDelete
  runMenuAction(action, { ...props, onDelete })
}
