import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import type { FlatList } from 'react-native'
import { showToast } from '../../../shared/store/toastStore'
import type { Message } from '../api/messages'
import type { MessageRowActions } from '../components/messageRowContext'
import type { ChatPermissions } from '../lib/chatPermissions'
import type { GroupedMessage } from '../lib/messageGroups'
import type { MessageActions } from './useMessageActions'

/** Quanto tempo a mensagem achada pelo "ir para" fica em destaque. */
export const JUMP_HIGHLIGHT_MS = 1600

/** Texto do desktop quando a original não está carregada. */
export const JUMP_NOT_FOUND = 'Não encontrei essa mensagem: ela pode ter sido apagada ou ser antiga demais.'

interface RowActionsInput {
  messages: Message[]
  actions: MessageActions
  permissions: ChatPermissions
  meId: string | undefined
  listRef: RefObject<FlatList<GroupedMessage> | null>
}

/** Monta o que cada linha do chat usa (MessageRowContext): menu, reações, citação e o destaque. */
export function useMessageRowActions({ messages, actions, permissions, meId, listRef }: RowActionsInput): MessageRowActions {
  const [jumped, setJumped] = useState<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current)
  }, [])

  const jumpTo = useCallback(
    (messageId: string) => {
      // A lista é invertida e cada mensagem é um item: o índice é o mesmo.
      const index = messages.findIndex((m) => m.id === messageId)
      if (index < 0) return showToast(JUMP_NOT_FOUND)
      listRef.current?.scrollToIndex({ index, viewPosition: 0.5, animated: true })
      setJumped(messageId)
      if (timer.current) clearTimeout(timer.current)
      timer.current = setTimeout(() => setJumped(null), JUMP_HIGHLIGHT_MS)
    },
    [messages, listRef]
  )

  const { menuFor, replyTo, editing, openMenu, openPicker, toggleReaction } = actions
  const highlightedId = menuFor?.id ?? editing?.id ?? replyTo?.id ?? jumped
  return useMemo(
    () => ({
      meId,
      canReact: permissions.canReact,
      highlightedId,
      openMenu,
      toggleReaction,
      addReaction: openPicker,
      jumpTo,
      findMessage: (id: string) => messages.find((m) => m.id === id)
    }),
    [meId, permissions.canReact, highlightedId, openMenu, toggleReaction, openPicker, jumpTo, messages]
  )
}
