import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError } from '../../../shared/api/client'
import { onRealtimeReconnect } from '../../../shared/api/realtime'
import { onWsEvent } from '../../../shared/api/ws'
import { useAuthStore } from '../../auth/store/authStore'
import { markConversationRead } from '../api/conversations'
import {
  listChannelMessages,
  listConversationMessages,
  MESSAGE_LIMIT,
  sendChannelMessage,
  isCommandAck,
  sendConversationMessage,
  type CommandAck,
  type ExtraMessageData,
  type Message
} from '../api/messages'
import { applyMessageEvent, withDeleted } from '../lib/messageEvents'
import { mergeMessages, oldestId } from '../lib/messageList'
import { joinRoom } from '../lib/roomSubscriptions'
import { sendOutcomeOf, type SendOutcome } from '../lib/sendOutcome'

export type LoadStatus = 'loading' | 'ready' | 'error'
export type { SendOutcome }

/** O que o chat mostra: um canal de texto ou uma conversa (DM ou grupo). */
export interface ChatTarget {
  kind: 'channel' | 'conversation'
  id: string
}

type EventPayload = { message?: Message }

const belongsTo = (target: ChatTarget, ids: { channel_id?: string | null; conversation_id?: string | null }): boolean =>
  (target.kind === 'channel' ? ids.channel_id : ids.conversation_id) === target.id

function fetchPage(target: ChatTarget, before?: string): Promise<Message[]> {
  const list = target.kind === 'channel' ? listChannelMessages : listConversationMessages
  return before ? list(target.id, before) : list(target.id)
}

const sendTo = (target: ChatTarget, content: string, extra?: ExtraMessageData): Promise<Message | CommandAck> =>
  target.kind === 'channel' ? sendChannelMessage(target.id, content, extra) : sendConversationMessage(target.id, content, extra)

/** Histórico, tempo real e envio do chat de um canal de texto ou de uma conversa. */
export function useRoomMessages(target: ChatTarget) {
  const { kind, id } = target
  const [messages, setMessages] = useState<Message[]>([])
  const [status, setStatus] = useState<LoadStatus>('loading')
  const [hasMore, setHasMore] = useState(true)
  const currentKey = useRef(`${kind}:${id}`)
  const loadingMore = useRef(false)
  const key = `${kind}:${id}`
  currentKey.current = key

  /** Busca a página mais recente e junta; respostas de outro chat (já trocado) são descartadas. */
  const fetchLatest = useCallback(
    async (showLoading: boolean) => {
      if (showLoading) setStatus('loading')
      try {
        const page = await fetchPage({ kind, id })
        if (currentKey.current !== key) return
        setMessages((current) => mergeMessages(current, page))
        if (showLoading) setHasMore(page.length >= MESSAGE_LIMIT)
        setStatus('ready')
      } catch {
        if (currentKey.current === key && showLoading) setStatus('error')
      }
    },
    [kind, id, key]
  )

  useEffect(() => {
    setMessages([])
    setHasMore(true)
    void fetchLatest(true)
    // Abrir a conversa a marca como lida (o desktop para de mostrar não lida).
    if (kind === 'conversation') void markConversationRead(id).catch(() => {})
  }, [fetchLatest, kind, id])

  useEffect(() => {
    const leaveRoom = joinRoom(key)
    const offEvents = onWsEvent((event) => {
      setMessages((current) => applyMessageEvent(current, event, { kind, id }, useAuthStore.getState().user?.id ?? null) ?? current)
      const incoming = (event.payload as EventPayload | null)?.message
      if (kind === 'conversation' && event.type === 'message:create' && incoming && belongsTo({ kind, id }, incoming)) {
        void markConversationRead(id).catch(() => {})
      }
    })
    const offReconnect = onRealtimeReconnect(() => void fetchLatest(false))
    return () => {
      leaveRoom()
      offEvents()
      offReconnect()
    }
  }, [key, kind, id, fetchLatest])

  const loadMore = useCallback(async () => {
    if (!hasMore || loadingMore.current || status !== 'ready') return
    loadingMore.current = true
    try {
      const page = await fetchPage({ kind, id }, oldestId(messages))
      if (currentKey.current !== key) return
      setMessages((current) => mergeMessages(current, page))
      setHasMore(page.length >= MESSAGE_LIMIT)
    } catch {
      // a próxima rolagem tenta de novo
    } finally {
      loadingMore.current = false
    }
  }, [kind, id, key, hasMore, messages, status])

  const send = useCallback(
    async (text: string, extra?: ExtraMessageData): Promise<SendOutcome> => {
      const content = text.trim()
      if (!content && !extra) return 'empty'
      try {
        const sent = await sendTo({ kind, id }, content, extra)
        if (!isCommandAck(sent)) setMessages((current) => mergeMessages(current, [sent]))
        return 'ok'
      } catch (err) {
        return sendOutcomeOf(err)
      }
    },
    [kind, id]
  )

  const retry = useCallback(() => fetchLatest(true), [fetchLatest])

  /** Muda uma mensagem na lista na hora (reação, fixar, edição); o evento do servidor confirma depois. */
  const patchMessage = useCallback((messageId: string, change: (m: Message) => Message) => {
    setMessages((current) => current.map((m) => (m.id === messageId ? change(m) : m)))
  }, [])

  /** Tira a mensagem da lista (excluída por mim; o evento do servidor não muda mais nada). */
  const dropMessage = useCallback((messageId: string) => {
    setMessages((current) => withDeleted(current, messageId))
  }, [])

  return { messages, status, hasMore, loadMore, send, retry, patchMessage, dropMessage }
}
