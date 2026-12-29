import { useCallback, useEffect, useRef } from 'react'
import { markConversationRead } from '../api/conversations'
import { isCommandAck, sendRoomMessage, type ExtraMessageData, type Message } from '../api/messages'
import { withDeleted } from '../lib/messageEvents'
import { mergeMessages } from '../lib/messageList'
import type { LoadStatus } from '../lib/roomWindow'
import { sendOutcomeOf, type SendOutcome } from '../lib/sendOutcome'
import { useRoomWindow } from './useRoomWindow'

export type { LoadStatus, SendOutcome }

/** O que o chat mostra: um canal de texto ou uma conversa (DM ou grupo). */
export interface ChatTarget {
  kind: 'channel' | 'conversation'
  id: string
}

/** DM ou grupo à vista: marca como lida ao abrir, ao voltar para ela e a cada mensagem que chega. */
function useConversationRead({ kind, id }: ChatTarget, seen: boolean, newestId: string | undefined): void {
  useEffect(() => {
    if (kind === 'conversation' && seen) void markConversationRead(id).catch(() => {})
  }, [kind, id, seen, newestId])
}

/** Histórico, tempo real e envio do chat de um canal de texto ou de uma conversa. `seen`: a pessoa está vendo a tela. */
export function useRoomMessages(target: ChatTarget, seen = true) {
  const { kind, id } = target
  /** A lista está no fim (quem mantém é a rolagem, useJumpToPresent). */
  const atEnd = useRef(true)
  const { win, setWin, open, loadMore, loadNewer, showAround } = useRoomWindow(target, atEnd)
  const { messages, status, hasMore, detached, missed } = win
  useConversationRead(target, seen, messages[0]?.id)

  const change = useCallback((apply: (list: Message[]) => Message[]) => setWin((w) => ({ ...w, messages: apply(w.messages) })), [setWin])

  const send = useCallback(
    async (text: string, extra?: ExtraMessageData): Promise<SendOutcome> => {
      const content = text.trim()
      if (!content && !extra) return 'empty'
      try {
        const sent = await sendRoomMessage({ kind, id }, content, extra)
        // Lendo o passado, o que envio aparece no presente: a tela volta para lá.
        if (detached) void open()
        else if (!isCommandAck(sent)) change((list) => mergeMessages(list, [sent]))
        return 'ok'
      } catch (err) {
        return sendOutcomeOf(err)
      }
    },
    [kind, id, detached, open, change]
  )

  /** Muda uma mensagem na lista na hora (reação, fixar, edição); o evento do servidor confirma depois. */
  const patchMessage = useCallback((messageId: string, patch: (m: Message) => Message) => change((list) => list.map((m) => (m.id === messageId ? patch(m) : m))), [change])

  /** Tira a mensagem da lista (excluída por mim; o evento do servidor não muda mais nada). */
  const dropMessage = useCallback((messageId: string) => change((list) => withDeleted(list, messageId)), [change])

  return { messages, status, hasMore, detached, missed, atEnd, loadMore, loadNewer, showAround, send, retry: open, patchMessage, dropMessage }
}

export type RoomMessages = ReturnType<typeof useRoomMessages>
