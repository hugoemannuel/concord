import { useCallback, useEffect, useMemo, useRef } from 'react'
import type { FlatList } from 'react-native'
import { useAuthStore } from '../../auth/store/authStore'
import { useMessageFavoritesStore } from '../../messageFavorites/store/messageFavoritesStore'
import { friendNicknames } from '../../personalNotes/store/friendNicknameStore'
import type { ExtraMessageData, Message } from '../api/messages'
import type { ComposerContext } from '../components/ComposerContextBar'
import type { GroupedMessage } from '../lib/messageGroups'
import { messagePreview } from '../lib/messagePreview'
import { authorNameOf } from './useAuthorName'
import { useChatPermissions } from './useChatPermissions'
import { useMentionDirectory } from './useMentionDirectory'
import { useMessageTextInfo } from './useMessageTextInfo'
import { useRoomTyping, useServerNicknameOf } from './useRoomTyping'
import { useMessageActions, type MessageActions } from './useMessageActions'
import { useMessageRowActions } from './useMessageRowActions'
import { usePollActions } from './usePollActions'
import type { ChatTarget, SendOutcome } from './useRoomMessages'

interface ChatActionsInput {
  /** O mesmo objeto entre os renders: as ações de cada linha dependem dele. */
  target: ChatTarget
  serverId: string | undefined
  /** As que estão na tela (sem as vencidas). */
  messages: Message[]
  send: (text: string, extra?: ExtraMessageData) => Promise<SendOutcome>
  patchMessage: (messageId: string, change: (m: Message) => Message) => void
  dropMessage: (messageId: string) => void
  showAround?: (messageId: string) => Promise<boolean>
}

/** A barra em cima do campo: editando ou respondendo (nenhuma das duas = sem barra). */
export function composerContext(actions: Pick<MessageActions, 'editing' | 'replyTo'>): ComposerContext | null {
  if (actions.editing) return { kind: 'edit', messageId: actions.editing.id }
  const reply = actions.replyTo
  if (!reply) return null
  return { kind: 'reply', messageId: reply.id, authorName: authorNameOf(reply, friendNicknames()), preview: messagePreview(reply) }
}

/**
 * Tudo que o chat usa para as ações da mensagem: permissões, o estado do menu, o que cada linha recebe, o envio
 * com resposta e as props do campo (responder/editar).
 */
export function useChatActions({ target, serverId, messages, send, patchMessage, dropMessage, showAround }: ChatActionsInput) {
  const meId = useAuthStore((s) => s.user?.id)
  useEffect(() => {
    if (meId) void useMessageFavoritesStore.getState().loadIds(meId)
  }, [meId])
  const inChannel = target.kind === 'channel'
  const permissions = useChatPermissions(inChannel ? serverId : undefined, inChannel ? target.id : undefined)
  const actions = useMessageActions({ room: target, meId, patchMessage, dropMessage })
  const listRef = useRef<FlatList<GroupedMessage>>(null)
  const baseRow = useMessageRowActions({ messages, actions, permissions, meId, listRef, room: target, patchMessage, showAround })
  const polls = usePollActions(target, patchMessage)
  const rowActions = useMemo(
    () => ({ ...baseRow, votePoll: polls.votePoll, endPoll: polls.endPoll, canModerate: permissions.canModerate }),
    [baseRow, polls, permissions.canModerate]
  )
  const directory = useMentionDirectory(inChannel ? serverId : undefined, inChannel ? undefined : target.id)
  const textInfo = useMessageTextInfo(directory, inChannel ? serverId : undefined)
  const typing = useRoomTyping(`${target.kind}:${target.id}`, meId, useServerNicknameOf(inChannel ? serverId : undefined))
  const { replyTo, cancelReply, editing, cancelEdit, submitEdit } = actions

  // Respondendo: a mensagem vai com o reply_to_id e a barra some quando envia.
  const sendWithReply = useCallback(
    async (text: string, extra?: ExtraMessageData) => {
      const outcome = await send(text, replyTo ? { ...extra, replyToId: replyTo.id } : extra)
      if (outcome === 'ok') cancelReply()
      return outcome
    },
    [send, replyTo, cancelReply]
  )

  const composer = {
    onSend: sendWithReply,
    context: composerContext(actions),
    onCancelContext: editing ? cancelEdit : cancelReply,
    editing: editing ? { id: editing.id, content: editing.content } : null,
    onSubmitEdit: submitEdit,
    mentions: { directory, canMentionEveryone: permissions.canMentionEveryone },
    allowExternalEmojis: permissions.canUseExternalEmojis,
    onCreatePoll: polls.createPoll
  }
  return { meId, permissions, actions, listRef, rowActions, textInfo, typing, composer }
}
