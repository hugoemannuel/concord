import { memo, useState } from 'react'
import type { Message } from '../api/messages'
import MusicMessage from '../../music/components/MusicMessage'
import { isMaestroMessageKind } from '../../music/lib/music'
import { messageMentionsMe, type MentionLabels } from '../lib/mentions'
import { useRolePingsMe } from '../hooks/useRolePingsMe'
import { canForward } from '../lib/forward'
import type { ReactionWant } from '../lib/reactions'
import { useForwardStore } from '../store/forwardStore'
import {
  hasReplyReference,
  messageBarActions,
  messageRowClass,
  topicEntry
} from '../lib/messageItem'
import { useMessageActionsState, type MessageActionsState } from '../hooks/useMessageActionsState'
import { useMessageAuthor, type MessageAuthorView } from '../hooks/useMessageAuthor'
import { useMessageReminder } from '../../agenda/hooks/useMessageReminder'
import { useMessageFavorite } from '../../messageFavorites/hooks/useMessageFavorite'
import { useReportModalStore } from '../../reports/store/reportModalStore'
import SalinhasPostMessage, { SALINHAS_POST_KIND } from '../../salinhasEmJogo/components/SalinhasPostMessage'
import InteractionLine from '../../botMessages/components/InteractionLine'
import SystemMessage from './SystemMessage'
import DisappearingNotice from '../../disappearing/components/DisappearingNotice'
import EmotePickerPopover from './EmotePickerPopover'
import MessageActionsBar from './MessageActionsBar'
import ReactionChips from './ReactionChips'
import TopicCard from '../../topics/components/TopicCard'
import ForwardedFrame from './forward/ForwardedFrame'
import DeleteMessageModal from './DeleteMessageModal'
import MessageContent from './MessageContent'
import MessageHeader from './MessageHeader'
import { BlockedMessageNotice, MessageGutter, MessageReplyReference } from './MessageParts'

export interface MessageItemProps {
  /** Continuação de uma sequência do mesmo autor: só o texto, sem avatar e nome. */
  grouped?: boolean
  canPin?: boolean
  onTogglePin?: () => void
  message: Message
  /** Canal de servidor: autor e resposta com o apelido daquele servidor. */
  serverId?: string
  isHighlighted: boolean
  /** Nome mostrado nos chips de menção (@nick -> apelido/nome). */
  mentionLabels?: MentionLabels
  onReply: () => void
  onReact: (emoji: string, want?: ReactionWant) => void
  onJumpToMessage: (messageId: string) => void
  onDelete: () => void
  onVote: (answerIds: number[]) => Promise<void>
  onEndPoll: () => Promise<void>
  onCopy: () => void
  onStartEdit: () => void
  onSaveEdit: (draft: string) => void
  onCancelEdit: () => void
  /** Esta mensagem está aberta na edição. */
  isEditing: boolean
  savingEdit: boolean
  /** ADD_REACTIONS no canal. */
  canReact: boolean
  /** MANAGE_MESSAGES no canal: apaga mensagem de outros e encerra enquete. */
  canModerate: boolean
  /** Em canais de sistema (#avisos e #musica) nenhuma mensagem pode ser excluída. */
  canDelete?: boolean
  /** SEND_MESSAGES num canal de texto comum: dá para criar tópico da mensagem. */
  canCreateTopic?: boolean
  /** Cria o tópico da mensagem ou abre o que ela já tem. */
  onTopic?: () => void
}

/** Tem texto selecionado que pega (ao menos em parte) este elemento? */
function selectionTouches(el: Element): boolean {
  const selection = window.getSelection()
  return Boolean(selection && !selection.isCollapsed && selection.containsNode(el, true))
}

/**
 * Botão direito na linha: sobre texto selecionado desta linha ou link fica o
 * menu do navegador/app (copiar, copiar link); sobre anexo (imagem/vídeo)
 * também não abre o do autor; no resto da linha, o menu do autor.
 */
function authorContextMenu(
  onAuthorMenu: ((e: React.MouseEvent) => void) | undefined
): (e: React.MouseEvent<HTMLDivElement>) => void {
  return (e) => {
    if (selectionTouches(e.currentTarget)) return
    if ((e.target as Element).closest('a, [data-message-media]')) return
    onAuthorMenu?.(e)
  }
}

/** Segurar o dedo abre o "Mais" da mensagem; o botão direito, o menu do autor. */
function rowContextMenu(
  actions: MessageActionsState,
  onAuthorMenu: ((e: React.MouseEvent) => void) | undefined
): (e: React.MouseEvent<HTMLDivElement>) => void {
  const authorMenu = authorContextMenu(onAuthorMenu)
  return (e) => {
    if (!actions.touchMenu(e)) authorMenu(e)
  }
}

/** Barra de ações (ao passar o mouse) e o seletor de emoji das reações. */
function MessageActions({
  item,
  author,
  actions,
  onAskDelete
}: {
  item: MessageItemProps
  author: MessageAuthorView
  actions: MessageActionsState
  /** Excluir pelo menu: pergunta antes. */
  onAskDelete: () => void
}): React.JSX.Element {
  const { message } = item
  const favorite = useMessageFavorite(message.id, actions.showBar)
  const reminder = useMessageReminder(message.id)
  const bar = messageBarActions(
    {
      message,
      meId: author.me?.id,
      isEditing: item.isEditing,
      canDelete: item.canDelete ?? true,
      canModerate: item.canModerate
    },
    {
      onCopy: item.onCopy,
      onStartEdit: item.onStartEdit,
      onDelete: item.onDelete,
      onReport: () =>
        useReportModalStore.getState().openMessage({
          messageId: message.id,
          authorId: message.author_id,
          authorName: author.name,
          preview: message.content || undefined,
          serverId: item.serverId
        })
    }
  )
  return (
    <>
      {actions.showBar && (
        <MessageActionsBar
          canReact={item.canReact}
          onReact={(emoji) => item.onReact(emoji, 'normal')}
          onTogglePicker={() => actions.togglePicker()}
          onToggleSuperPicker={() => actions.togglePicker(null, true)}
          onReply={item.onReply}
          onForward={canForward(message) ? () => useForwardStore.getState().open(message) : undefined}
          topic={topicEntry(message, item.canCreateTopic, item.onTopic)}
          onCopy={bar.onCopy}
          onEdit={bar.onEdit}
          canPin={item.canPin}
          isPinned={Boolean(message.pinned_at)}
          onTogglePin={item.onTogglePin}
          isFavorite={favorite.isFavorite}
          onToggleFavorite={favorite.toggle}
          hasReminder={reminder.hasReminder}
          onRemind={reminder.open}
          onDelete={bar.onDelete && onAskDelete}
          onDeleteNow={bar.onDelete}
          deleteTitle={bar.deleteTitle}
          onReport={bar.onReport}
          expanded={actions.expanded}
          menuOpen={actions.menuOpen}
          onMenuOpenChange={actions.setMenuOpen}
        />
      )}
      {actions.pickerOpen && item.canReact && (
        <EmotePickerPopover
          anchor={actions.pickerAnchor}
          destination={{ serverId: item.serverId, channelId: item.message.channel_id }}
          superReaction={{ initial: actions.pickerSuper }}
          onSelect={item.onReact}
          onClose={actions.closePicker}
        />
      )}
    </>
  )
}

/** A linha de uma mensagem comum (nem de sistema, nem escondida por bloqueio). */
function MessageRow({
  item,
  author,
  actions
}: {
  item: MessageItemProps
  author: MessageAuthorView
  actions: MessageActionsState
}): React.JSX.Element {
  const { message } = item
  // Autor bloqueado e revelado: sem agrupar, para a linha não ficar sem nome.
  const compact = Boolean(item.grouped) && !author.blocked
  const rolePing = useRolePingsMe(message)
  const [asking, setAsking] = useState(false)
  return (
    <>
      <div
        id={`msg-${message.id}`}
        data-message-row=""
        className={messageRowClass(
          compact,
          messageMentionsMe(message, author.me) || rolePing,
          item.isHighlighted
        )}
        {...actions.rowProps}
        onContextMenu={rowContextMenu(actions, author.onMenu)}
      >
        {hasReplyReference(message) && (
          <MessageReplyReference
            message={message}
            serverId={item.serverId}
            onJumpToMessage={item.onJumpToMessage}
          />
        )}

        <InteractionLine interaction={message.interaction} serverId={item.serverId} />

        <div className="flex gap-3">
          <MessageGutter
            compact={compact}
            message={message}
            name={author.name}
            avatarUrl={author.avatarUrl}
            active={actions.showBar}
            onOpenProfile={author.openProfile}
          />
          <div className="min-w-0 flex-1">
            <MessageHeader
              compact={compact}
              message={message}
              name={author.name}
              nickname={author.nickname}
              paint={author.paint}
              iconRole={author.iconRole}
              onOpenProfile={author.openProfile}
            />
            <ForwardedFrame from={message.forwarded_from}>
              <MessageContent
                message={message}
                mentionLabels={item.mentionLabels}
                isEditing={item.isEditing}
                savingEdit={item.savingEdit}
                onSaveEdit={item.onSaveEdit}
                onCancelEdit={item.onCancelEdit}
                canEndPoll={author.isMine || item.canModerate}
                onVote={item.onVote}
                onEndPoll={item.onEndPoll}
              />
            </ForwardedFrame>
            <ReactionChips
              reactions={message.reactions ?? []}
              meId={author.me?.id}
              canReact={item.canReact}
              serverId={item.serverId}
              pickerAnchor={actions.pickerAnchor}
              onReact={(emoji) => item.onReact(emoji)}
              onOpenPicker={(anchor) => actions.togglePicker(anchor)}
            />
            {message.topic && item.onTopic && (
              <TopicCard topic={message.topic} onOpen={item.onTopic} />
            )}
          </div>

          <MessageActions item={item} author={author} actions={actions} onAskDelete={() => setAsking(true)} />
        </div>
      </div>
      {/* Fora da linha: o foco e o toque na janela não contam como na mensagem. */}
      {asking && <DeleteMessageModal onConfirm={item.onDelete} onClose={() => setAsking(false)} />}
    </>
  )
}

/** Uma mensagem do chat: de sistema, escondida (autor bloqueado) ou a linha comum. */
function MessageItem(props: MessageItemProps): React.JSX.Element {
  const { message } = props
  const author = useMessageAuthor(message, props.serverId)
  const actions = useMessageActionsState()
  const [revealBlocked, setRevealBlocked] = useState(false)

  if (isMaestroMessageKind(message.system_kind)) return <MusicMessage message={message} />
  if (message.system_kind === 'disappearing') return <DisappearingNotice message={message} />
  if (message.system_kind === SALINHAS_POST_KIND) return <SalinhasPostMessage message={message} />
  if (message.system_kind) return <SystemMessage message={message} />
  if (author.blocked && !revealBlocked) {
    return <BlockedMessageNotice messageId={message.id} onReveal={() => setRevealBlocked(true)} />
  }
  return <MessageRow item={props} author={author} actions={actions} />
}

export default memo(MessageItem)
