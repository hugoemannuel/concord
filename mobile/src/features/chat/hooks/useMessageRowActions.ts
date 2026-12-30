import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import type { FlatList } from 'react-native'
import { useStableCallback } from '../../../shared/hooks/useStableCallback'
import { showToast } from '../../../shared/store/toastStore'
import { suppressEmbeds } from '../../linkpreview/api/linkPreviews'
import type { RoomRef } from '../api/messageActions'
import type { Message } from '../api/messages'
import type { MessageRowActions } from '../components/messageRowContext'

/** O que a linha recebe daqui; arrastar para responder, enquete e moderação entram no useChatActions. */
type BaseRowActions = Omit<MessageRowActions, 'swipeReply' | 'votePoll' | 'endPoll' | 'canModerate'>
import type { ChatPermissions } from '../lib/chatPermissions'
import type { GroupedMessage } from '../lib/messageGroups'
import type { MessageActions } from './useMessageActions'

/** Quanto tempo a mensagem achada pelo "ir para" fica em destaque. */
export const JUMP_HIGHLIGHT_MS = 1600

/** Falhou ao tirar as prévias (rede, permissão). */
export const REMOVE_EMBEDS_FAILED = 'Não foi possível remover as prévias.'

/** Texto do desktop quando a original não existe mais. */
export const JUMP_NOT_FOUND = 'Não encontrei essa mensagem: ela pode ter sido apagada ou ser antiga demais.'

interface RowActionsInput {
  messages: Message[]
  actions: MessageActions
  permissions: ChatPermissions
  meId: string | undefined
  listRef: RefObject<FlatList<GroupedMessage> | null>
  room: RoomRef
  patchMessage: (messageId: string, change: (m: Message) => Message) => void
  /** Busca o histórico em volta de uma mensagem que não está carregada; falso se ela não existe mais. */
  showAround?: (messageId: string) => Promise<boolean>
}

/**
 * "Ir para": rola até a mensagem e a destaca por um tempo. Não carregada (busca, fixada, resposta a uma antiga),
 * busca o trecho em volta dela primeiro. `messages`: exatamente as da lista, porque o índice é o mesmo.
 */
function useJumpTo({ messages, listRef, showAround }: Pick<RowActionsInput, 'messages' | 'listRef' | 'showAround'>) {
  const [jumped, setJumped] = useState<string | null>(null)
  const [pending, setPending] = useState<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current)
  }, [])

  const land = useStableCallback((messageId: string, animated: boolean): boolean => {
    const index = messages.findIndex((m) => m.id === messageId)
    if (index < 0) return false
    listRef.current?.scrollToIndex({ index, viewPosition: 0.5, animated })
    setJumped(messageId)
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => setJumped(null), JUMP_HIGHLIGHT_MS)
    return true
  })

  // O trecho buscado já está na lista: agora dá para rolar até ela.
  useEffect(() => {
    if (pending && land(pending, false)) setPending(null)
  }, [pending, messages, land])

  const jumpTo = useStableCallback(async (messageId: string) => {
    if (land(messageId, true)) return
    if (await showAround?.(messageId)) setPending(messageId)
    else showToast(JUMP_NOT_FOUND)
  })
  return { jumped, jumpTo }
}

/** Monta o que cada linha do chat usa (MessageRowContext): menu, reações, citação e o destaque. */
export function useMessageRowActions({ messages, actions, permissions, meId, listRef, room, patchMessage, showAround }: RowActionsInput): BaseRowActions {
  const { jumped, jumpTo } = useJumpTo({ messages, listRef, showAround })
  // Estável: com a lista nas dependências, cada mensagem que chega redesenharia todas as linhas.
  const findMessage = useStableCallback((id: string) => messages.find((m) => m.id === id))

  // A sala também recebe o message:update; aplicar a resposta já tira o cartão na hora.
  const removeEmbeds = useCallback(
    async (message: Message) => {
      try {
        const updated = await suppressEmbeds(room, message.id)
        patchMessage(message.id, (m) => ({ ...m, ...updated, embeds_suppressed: true }))
      } catch {
        showToast(REMOVE_EMBEDS_FAILED, 'error')
      }
    },
    [room, patchMessage]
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
      findMessage,
      removeEmbeds
    }),
    [meId, permissions.canReact, highlightedId, openMenu, toggleReaction, openPicker, jumpTo, findMessage, removeEmbeds]
  )
}
