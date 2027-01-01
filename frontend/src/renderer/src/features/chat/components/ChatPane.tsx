import { useCallback, useEffect, useRef, useState } from 'react'
import { useAuthStore } from '../../auth/store/authStore'
import { useChatStore } from '../store/chatStore'
import type { Message } from '../api/messages'
import { showToast } from '../../../shared/store/toastStore'
import { useStableHandlers } from '../../../shared/hooks/useStableHandlers'
import { useTailReplies } from '../hooks/useTailReplies'
import { useServerNicknames } from '../../servers/hooks/useServerNames'
import { lastEditableMessage } from '../lib/messageEdit'
import { messageRowProps, type MessageRowHandlers } from '../lib/messageRows'
import ChatMessageRow from './ChatMessageRow'
import ChatComposer from './ChatComposer'
import { copyText } from '../../../shared/lib/clipboard'
import CreatePollModal from './CreatePollModal'
import { usePinStore } from '../store/pinStore'
import { useAttachmentDraft } from '../hooks/useAttachmentDraft'
import { uploadAttachment } from '../api/attachments'
import { useRoomState } from '../hooks/useRoomState'
import { useMessageEditing } from '../hooks/useMessageEditing'
import { useFileDropZone } from '../hooks/useFileDropZone'
import { useMentionLabels } from '../hooks/useMentionLabels'
import TypingIndicator from './TypingIndicator'
import type { ReplyState } from '../lib/sendFailure'
import {
  ATTACH_DENIED,
  DIRECT_CHAT_PERMISSIONS,
  type ChatPermissions
} from '../lib/chatPermissions'
import { actionErrorMessage } from '../../servers/lib/permissionErrors'
import { useStickToBottom } from '../hooks/useStickToBottom'
import { useJumpToPresent } from '../hooks/useJumpToPresent'
import JumpToPresentButton from './JumpToPresentButton'
import { useOlderMessages } from '../hooks/useOlderMessages'
import { useInfiniteScrollOlder } from '../hooks/useInfiniteScrollOlder'
import { useInfiniteScrollNewer } from '../hooks/useInfiniteScrollNewer'
import { useMessageJump } from '../hooks/useMessageJump'
import { useAutoFocusComposer } from '../hooks/useAutoFocusComposer'
import OlderMessagesLoader from './OlderMessagesLoader'
import PinnedMessageBar from './PinnedMessageBar'
import {
  DropOverlay,
  EmptyRoomNotice,
  MessageListTail,
  RoomLoadingGate
} from './MessageListStates'
import { useRoomMessages } from '../hooks/useRoomMessages'
import { useHideExpired } from '../../disappearing/hooks/useHideExpired'
import { useChannelPins } from '../hooks/useChannelPins'
import { useReactToMessage } from '../hooks/useReactToMessage'
import { composerDisabledReason, inRoom, messageAuthorName } from '../lib/chatPaneView'
import { useChatWindowStore } from '../store/chatWindowStore'
import { loadNewerInRoom } from '../store/chatRoomNavigation'
import { focusRoom } from '../store/focusRoom'
import { useMessageTopic } from '../../topics/hooks/useTopicFlows'

const NO_MENTIONABLE: Mentionable[] = []

export interface Mentionable {
  username: string
  display_name: string
  /** Apelido no servidor (só em canal de servidor). */
  nickname?: string | null
}

interface ChatPaneProps {
  room: string
  /**
   * Canal de servidor: os nomes saem com o apelido de cada um naquele
   * servidor. Sem isso (DM, grupo), vale o nome de exibição.
   */
  serverId?: string
  placeholder?: string
  /** Quem pode ser marcado com @ (membros do servidor, ou a pessoa da DM). */
  mentionable?: Mentionable[]
  /** Sugere @all/@here (canal de servidor, só dono e moderadores). */
  canMentionEveryone?: boolean
  /** Troca o campo de mensagem por este aviso (ex.: DM com alguém bloqueado). */
  disabledReason?: string
  /** O que a pessoa pode neste canal (cargos). Sem isso (DM), vale o padrão do chat. */
  permissions?: ChatPermissions
  /** Se falso (ex.: canais de sistema #avisos e #musica), esconde a ação de excluir mensagens. */
  canDeleteMessages?: boolean
  /** Dá para criar tópico a partir das mensagens (canal de texto comum). */
  canCreateTopic?: boolean
}

function ChatPane({
  room,
  serverId,
  placeholder = 'Digite sua mensagem',
  mentionable = NO_MENTIONABLE,
  canMentionEveryone = false,
  disabledReason: disabledReasonProp,
  permissions = DIRECT_CHAT_PERMISSIONS,
  canDeleteMessages = true,
  canCreateTopic = false
}: ChatPaneProps): React.JSX.Element {
  // Sem SEND_MESSAGES o campo de mensagem dá lugar ao aviso.
  const disabledReason = composerDisabledReason(disabledReasonProp, permissions)
  const { messages: stored, hasMore, loading, pendingCount } = useRoomMessages(room)
  const messages = useHideExpired(stored)
  const openRoom = useChatStore((s) => s.openRoom)
  const deleteFromRoom = useChatStore((s) => s.deleteFromRoom)
  const reactToMessage = useReactToMessage(room)
  const createPollInRoom = useChatStore((s) => s.createPollInRoom)
  const votePollInRoom = useChatStore((s) => s.votePollInRoom)
  const endPollInRoom = useChatStore((s) => s.endPollInRoom)
  const [pollOpen, setPollOpen] = useRoomState(room, false)
  const openPoll = useCallback(() => setPollOpen(true), [setPollOpen])
  const meId = useAuthStore((s) => s.user?.id)

  const [replyState, setReplyState] = useState<ReplyState | null>(null)
  const replyingTo = inRoom(replyState, room, 'message')
  const inputRef = useRef<HTMLTextAreaElement>(null)
  useAutoFocusComposer({ room, inputRef, canSend: !disabledReason })
  const { drafts, addFiles: addDraftFiles, replace, remove: removeAttachment } = useAttachmentDraft(
    room,
    uploadAttachment,
    'any'
  )
  /** Sem ATTACH_FILES, arrastar, colar ou escolher arquivos só avisa. */
  const addFiles = (files: File[]): void => {
    if (files.length === 0) return
    if (!permissions.canAttach) {
      showToast.error(ATTACH_DENIED)
      return
    }
    addDraftFiles(files)
  }
  const drop = useFileDropZone(addFiles, permissions.canAttach ? drafts.length : null)
  // Sala atual, para um envio que termina depois da troca de sala não limpar
  // o campo da sala nova.
  const roomRef = useRef(room)
  useEffect(() => {
    roomRef.current = room
  }, [room])
  const { editingId, savingEdit, startEdit, closeEdit, saveEdit } = useMessageEditing({
    room,
    roomRef,
    inputRef
  })
  const nicknames = useServerNicknames(serverId)
  const labels = useMentionLabels(mentionable, messages, nicknames)

  const ephemeralCount = useTailReplies()
  const detached = useChatWindowStore((s) => Boolean(s.detachedByRoom[room]))
  const detachedMissedCount = useChatWindowStore((s) => s.missedByRoom[room] ?? 0)
  // As pendentes ("enviando…") contam: a própria mensagem aparece embaixo.
  const total = messages.length + ephemeralCount + pendingCount
  const stickToBottom = useRef(true)
  const { scrollRef, contentRef, bottomRef, onScroll, snapToBottom } = useStickToBottom({
    room,
    loading,
    total,
    stickToBottom
  })
  const jump = useJumpToPresent({
    room,
    messages,
    selfId: meId,
    detached,
    detachedMissedCount
  })

  useEffect(() => {
    stickToBottom.current = true
    void openRoom(room)
    return () => {
      useChatStore.getState().closeRoom(room)
    }
  }, [room, openRoom])

  const leaveBottom = (): void => {
    stickToBottom.current = false
  }
  const { loadingOlder, loadOlder, cancelAnchor } = useOlderMessages({
    room,
    messages,
    scrollRef,
    onLeaveBottom: leaveBottom
  })
  const olderSentinelRef = useInfiniteScrollOlder({
    scrollRef,
    hasMore,
    loading,
    resetKey: `${room}:${messages[0]?.id}`,
    onReachTop: () => void loadOlder()
  })
  const newerSentinelRef = useInfiniteScrollNewer({
    scrollRef,
    detached,
    loading,
    resetKey: `${room}:${messages.at(-1)?.id}`,
    onReachBottom: () => loadNewerInRoom(room)
  })

  const followBottom = (): void => {
    stickToBottom.current = true
  }

  const handleScroll = (e: React.UIEvent<HTMLDivElement>): void => {
    onScroll(e.currentTarget)
    jump.onScroll(e.currentTarget, stickToBottom.current)
  }

  // ↑ no campo vazio edita a sua última mensagem (como no Discord).
  const editLast = (): boolean => {
    const last = lastEditableMessage(messages, meId)
    if (last) startEdit(last.id)
    return last !== null
  }

  const handleDelete = async (messageId: string): Promise<void> => {
    try {
      await deleteFromRoom(room, messageId)
      if (replyingTo?.id === messageId) {
        setReplyState(null)
      }
    } catch (err) {
      showToast.error(actionErrorMessage(err, 'Falha ao excluir mensagem.'))
    }
  }

  const handleStartReply = (message: Message): void => {
    setReplyState({ room, message })
    requestAnimationFrame(() => inputRef.current?.focus())
  }

  const { highlightedId, handleJumpToMessage, handleReturnToPresent } = useMessageJump({
    room,
    roomRef,
    loading,
    scrollRef,
    onLeaveBottom: leaveBottom,
    cancelOlderAnchor: cancelAnchor,
    clearJumpState: jump.clearJumpState,
    snapToBottom
  })

  const { channelId, pins } = useChannelPins(room)
  const isChannel = channelId !== null

  const handleTogglePin = async (message: Message): Promise<void> => {
    if (!channelId) return
    if (message.pinned_at) {
      await usePinStore.getState().unpin(channelId, message.id)
    } else {
      await usePinStore.getState().pin(channelId, message.id)
    }
  }

  const onTopic = useMessageTopic(serverId)
  // Um objeto fixo para todas as linhas: o memo delas não cai a cada render.
  const rowHandlers = useStableHandlers<MessageRowHandlers>({
    onReply: handleStartReply,
    onReact: reactToMessage,
    onJumpToMessage: (messageId) => void handleJumpToMessage(messageId),
    onDelete: (m) => handleDelete(m.id),
    onVote: (m, answerIds) => votePollInRoom(room, m.id, answerIds),
    onEndPoll: (m) => endPollInRoom(room, m.id),
    onCopy: (m) => copyText(m.content),
    onStartEdit: (m) => startEdit(m.id),
    onSaveEdit: (m, text) => void saveEdit(m, text),
    onCancelEdit: closeEdit,
    onTogglePin: (m) => void handleTogglePin(m),
    onTopic
  })
  const rowView = { highlightedId, editingId, savingEdit }

  return (
    <div
      className="relative flex min-h-0 flex-1 flex-col"
      onFocusCapture={() => focusRoom(room)}
      {...drop.zoneProps}
    >
      <DropOverlay visible={drop.dragging} />

      <PinnedMessageBar
        pins={pins}
        nicknames={nicknames}
        onJump={(id) => void handleJumpToMessage(id)}
      />

      {/* Sem o scroll anchoring do navegador: a âncora do loadOlder é a única. */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto [overflow-anchor:none]"
        onScroll={handleScroll}
      >
        <RoomLoadingGate loading={loading}>
          <div ref={contentRef} className="flex min-h-full flex-col justify-end py-4">
            <OlderMessagesLoader ref={olderSentinelRef} visible={hasMore} loading={loadingOlder} />
            <EmptyRoomNotice empty={messages.length === 0} />
            {messages.map((m, i) => (
              <ChatMessageRow
                key={m.id}
                {...messageRowProps(messages, i, rowView)}
                serverId={serverId}
                mentionLabels={labels}
                canReact={permissions.canReact}
                canModerate={permissions.canModerate}
                canDelete={canDeleteMessages}
                canPin={isChannel && permissions.canModerate}
                canCreateTopic={canCreateTopic}
                handlers={rowHandlers}
              />
            ))}
            {detached && <div ref={newerSentinelRef} aria-hidden="true" className="h-1 shrink-0" />}
            <MessageListTail room={room} serverId={serverId} bottomRef={bottomRef} />
          </div>
        </RoomLoadingGate>
      </div>

      <div className="relative shrink-0 px-4 max-md:px-2">
        <JumpToPresentButton
          visible={jump.visible}
          newCount={jump.newCount}
          onClick={() => void handleReturnToPresent()}
        />
        <ChatComposer
          room={room}
          serverId={serverId}
          placeholder={placeholder}
          mentionable={mentionable}
          canMentionEveryone={canMentionEveryone}
          disabledReason={disabledReason}
          permissions={permissions}
          isChannel={isChannel}
          inputRef={inputRef}
          roomRef={roomRef}
          followBottom={followBottom}
          replyingTo={replyingTo}
          replyAuthor={messageAuthorName(replyingTo, nicknames)}
          setReplyState={setReplyState}
          drafts={drafts}
          addFiles={addFiles}
          removeAttachment={removeAttachment}
          replaceAttachment={replace}
          onPaste={drop.onPaste}
          onEditLast={editLast}
          onOpenPoll={openPoll}
        />
        <TypingIndicator room={room} serverId={serverId} />
      </div>
      <CreatePollModal
        open={pollOpen}
        onClose={() => setPollOpen(false)}
        onCreate={(input) => createPollInRoom(room, input)}
      />
    </div>
  )
}

export default ChatPane
