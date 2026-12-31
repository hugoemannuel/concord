import { useState } from 'react'
import { messageMenuGroups, quickReactions, shiftActions, type MessageMenuAction } from '../lib/messageMenu'
import { AddReactionIcon, MoreIcon, ReplyIcon, SparkleIcon } from '../../../shared/ui/icons'
import ActionMenu from '../../../shared/ui/ActionMenu'
import ShiftActions from './ShiftActions'

const iconButton =
  'flex h-8 w-8 cursor-pointer items-center justify-center rounded text-secondary transition-colors hover:bg-fg/10 hover:text-strong focus-ring'

interface MessageActionsBarProps {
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
  deleteTitle?: string
  onReport?: () => void
  /** Shift apertado: um atalho por ação no lugar das reações rápidas e do "Mais". */
  expanded?: boolean
  /** Menu "Mais" controlado por fora (a barra fica na tela enquanto ele está aberto). */
  menuOpen?: boolean
  onMenuOpenChange?: (open: boolean) => void
}

/** Roda o handler da ação escolhida (no "Mais" ou nos atalhos do Shift). */
function runMenuAction(action: MessageMenuAction, props: MessageActionsBarProps): void {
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

const topicItem = (topic: MessageActionsBarProps['topic']): 'open' | 'create' | undefined =>
  topic && (topic.exists ? 'open' : 'create')

/** Itens do "Mais" pelo que veio: cada ação só entra quando o handler vem. */
function menuGroups(props: MessageActionsBarProps): ReturnType<typeof messageMenuGroups> {
  return messageMenuGroups({
    canReact: props.canReact,
    canSuperReact: Boolean(props.onToggleSuperPicker),
    canEdit: Boolean(props.onEdit),
    canForward: Boolean(props.onForward),
    topic: topicItem(props.topic),
    canPin: Boolean(props.canPin && props.onTogglePin),
    isPinned: Boolean(props.isPinned),
    canFavorite: Boolean(props.onToggleFavorite),
    isFavorite: Boolean(props.isFavorite),
    canRemind: Boolean(props.onRemind),
    hasReminder: Boolean(props.hasReminder),
    canCopy: Boolean(props.onCopy),
    canDelete: Boolean(props.onDelete),
    deleteLabel: props.deleteTitle ?? 'Excluir mensagem',
    canReport: Boolean(props.onReport)
  })
}

/** Reações rápidas, a divisória e o "Adicionar reação" (só com permissão de reagir). */
function ReactionButtons({
  onReact,
  onTogglePicker,
  onToggleSuperPicker
}: Pick<
  MessageActionsBarProps,
  'onReact' | 'onTogglePicker' | 'onToggleSuperPicker'
>): React.JSX.Element {
  return (
    <>
      {quickReactions().map((emoji) => (
        <button
          key={emoji}
          type="button"
          onClick={() => onReact(emoji)}
          title={`Reagir com ${emoji}`}
          aria-label={`Reagir com ${emoji}`}
          className={`${iconButton} text-ds-lg leading-none hover:scale-110`}
        >
          {emoji}
        </button>
      ))}
      <div role="separator" aria-orientation="vertical" className="mx-0.5 h-5 w-px bg-fg/15" />
      <button
        type="button"
        // Sem repassar o evento: a barra abre o seletor no canto da linha, sem âncora.
        onClick={() => onTogglePicker()}
        title="Adicionar reação"
        aria-label="Adicionar reação"
        className={iconButton}
      >
        <AddReactionIcon className="h-5 w-5" />
      </button>
      {onToggleSuperPicker && (
        <button
          type="button"
          onClick={() => onToggleSuperPicker()}
          title="Adicionar super reação"
          aria-label="Adicionar super reação"
          className={iconButton}
        >
          <SparkleIcon className="h-5 w-5" />
        </button>
      )}
    </>
  )
}

/** A barra de sempre: reações rápidas, responder e o "Mais". */
function DefaultActions(props: MessageActionsBarProps): React.JSX.Element {
  // O "…" vira a âncora do menu (estado, não ref: o render lê).
  const [moreButton, setMoreButton] = useState<HTMLButtonElement | null>(null)
  const [ownMenuOpen, setOwnMenuOpen] = useState(false)
  const menuOpen = props.menuOpen ?? ownMenuOpen
  const setMenuOpen = props.onMenuOpenChange ?? setOwnMenuOpen

  return (
    <>
      {props.canReact && (
        <ReactionButtons
          onReact={props.onReact}
          onTogglePicker={props.onTogglePicker}
          onToggleSuperPicker={props.onToggleSuperPicker}
        />
      )}
      <button
        type="button"
        onClick={props.onReply}
        title="Responder"
        aria-label="Responder"
        className={iconButton}
      >
        <ReplyIcon className="h-5 w-5" />
      </button>
      <button
        ref={setMoreButton}
        type="button"
        onClick={() => setMenuOpen(!menuOpen)}
        title="Mais"
        aria-label="Mais"
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        className={`${iconButton} ${menuOpen ? 'bg-fg/10 text-strong' : ''}`}
      >
        <MoreIcon className="h-5 w-5" />
      </button>
      {menuOpen && moreButton && (
        <ActionMenu
          anchor={moreButton}
          groups={menuGroups(props)}
          onAction={(action) => runMenuAction(action, props)}
          onClose={() => setMenuOpen(false)}
        />
      )}
    </>
  )
}

/**
 * Barra compacta de ícones sobre a mensagem (como no Discord): 3 reações
 * rápidas, adicionar reação, adicionar super reação, responder e "Mais", que abre o menu com as
 * outras ações (editar, encaminhar, fixar, favoritar, copiar, excluir...). Cada ação do menu só
 * aparece quando o handler vem. Com `expanded` (Shift apertado), as ações do menu ficam lado a lado.
 */
function MessageActionsBar(props: MessageActionsBarProps): React.JSX.Element {
  return (
    <div
      role="toolbar"
      aria-label="Ações da mensagem"
      className="absolute -top-4 right-4 z-20 flex items-center gap-0.5 rounded-lg border border-subtle bg-floating p-0.5 shadow-lg"
    >
      {props.expanded ? (
        <ShiftActions items={shiftActions(menuGroups(props))} onAction={(action) => runMenuAction(action, props)} />
      ) : (
        <DefaultActions {...props} />
      )}
    </div>
  )
}

export default MessageActionsBar
