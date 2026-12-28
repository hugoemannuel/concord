import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { onRealtimeReconnect } from '../../../shared/api/realtime'
import { onWsEvent } from '../../../shared/api/ws'
import { useAuthStore } from '../../auth/store/authStore'
import { listRoomMessages, type Message, type MessageCursor } from '../api/messages'
import { newestId, oldestId } from '../lib/messageList'
import { joinRoom } from '../lib/roomSubscriptions'
import { afterReconnect, aroundWindow, EMPTY_WINDOW, presentWindow, withLiveEvent, withNewer, withOlder, type RoomWindow } from '../lib/roomWindow'
import type { ChatTarget } from './useRoomMessages'

type Apply = (win: RoomWindow, page: Message[]) => RoomWindow

/**
 * O histórico carregado da sala e as buscas que o mudam: abrir, rolar para os dois lados, pular para uma mensagem
 * antiga, voltar ao presente e se recompor quando a conexão volta. `atEnd`: a pessoa está no fim da lista.
 */
export function useRoomWindow({ kind, id }: ChatTarget, atEnd: RefObject<boolean>) {
  const [win, setWin] = useState<RoomWindow>(EMPTY_WINDOW)
  const current = useRef(win)
  current.current = win
  // Muda a cada troca de sala ou salto: a resposta de uma busca anterior chega e é descartada.
  const epoch = useRef(0)
  const paging = useRef(false)

  const load = useCallback(
    async (apply: Apply, cursor?: MessageCursor): Promise<Message[] | null> => {
      const mine = epoch.current
      const page = await listRoomMessages({ kind, id }, cursor)
      if (mine !== epoch.current) return null
      setWin((w) => apply(w, page))
      return page
    },
    [kind, id]
  )

  /** Abre a sala (ou tenta de novo) na página mais nova. */
  const open = useCallback(async () => {
    const mine = ++epoch.current
    paging.current = false
    setWin((w) => ({ ...w, status: 'loading' }))
    try {
      await load((_, page) => presentWindow(page))
    } catch {
      if (mine === epoch.current) setWin((w) => ({ ...w, status: 'error' }))
    }
  }, [load])

  useEffect(() => {
    setWin(EMPTY_WINDOW)
    void open()
    return () => void epoch.current++
  }, [open])

  useEffect(() => {
    const leaveRoom = joinRoom(`${kind}:${id}`)
    const offEvents = onWsEvent((event) => setWin((w) => withLiveEvent(w, event, { kind, id }, useAuthStore.getState().user?.id ?? null)))
    const offReconnect = onRealtimeReconnect(() => void load((w, page) => afterReconnect(w, page, atEnd.current)).catch(() => {}))
    return () => {
      leaveRoom()
      offEvents()
      offReconnect()
    }
  }, [kind, id, load, atEnd])

  /** Uma página por vez; se a rede falhar, a próxima rolagem tenta de novo. */
  const turnPage = useCallback(
    async (apply: Apply, cursor: MessageCursor) => {
      if (paging.current || current.current.status !== 'ready') return
      paging.current = true
      const mine = epoch.current
      await load(apply, cursor).catch(() => null)
      if (mine === epoch.current) paging.current = false
    },
    [load]
  )
  const loadMore = useCallback(async () => {
    const { hasMore, messages } = current.current
    if (hasMore) await turnPage(withOlder, { before: oldestId(messages) })
  }, [turnPage])
  const loadNewer = useCallback(async () => {
    const { detached, messages } = current.current
    if (detached) await turnPage(withNewer, { after: newestId(messages) })
  }, [turnPage])

  /** Mostra o histórico em volta de uma mensagem antiga. Devolve se ela existe (apagada ou sem rede: não mexe). */
  const showAround = useCallback(
    async (messageId: string): Promise<boolean> => {
      epoch.current++
      paging.current = false
      const page = await load((w, found) => (found.some((m) => m.id === messageId) ? aroundWindow(found) : w), { around: messageId }).catch(() => null)
      return Boolean(page?.some((m) => m.id === messageId))
    },
    [load]
  )

  return { win, setWin, open, loadMore, loadNewer, showAround }
}
