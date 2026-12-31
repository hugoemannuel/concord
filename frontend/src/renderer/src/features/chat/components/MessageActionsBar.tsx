import { useState } from 'react'
import { messageMenuGroups, quickReactions, shiftActions } from '../lib/messageMenu'
import { AddReactionIcon, MoreIcon, ReplyIcon, SparkleIcon } from '../../../shared/ui/icons'
import { runMenuAction, runShiftAction, type MessageActionsBarProps } from '../lib/messageMenuRun'
import ActionMenu from '../../../shared/ui/ActionMenu'
import ShiftActions from './ShiftActions'

const iconButton =
  'flex h-8 w-8 cursor-pointer items-center justify-center rounded text-secondary transition-colors hover:bg-fg/10 hover:text-strong focus-ring'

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
        <ShiftActions items={shiftActions(menuGroups(props))} onAction={(action) => runShiftAction(action, props)} />
      ) : (
        <DefaultActions {...props} />
      )}
    </div>
  )
}

export default MessageActionsBar
