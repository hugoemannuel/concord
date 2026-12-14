import { sessionGuard } from '../../auth/lib/sessionGuard'
import { fetchRoomMessages, type Message } from '../api/messages'
import { mergeMessages } from '../lib/messageOrder'
import { analyzeAroundWindow, applyNewerPage, presentPageResult } from '../lib/messageWindow'
import { isChatRoomOpen, useChatStore, type RoomKey } from './chatStore'
import { useChatWindowStore } from './chatWindowStore'

export interface JumpToMessageResult {
  found: boolean
  /** true: a lista em memória foi trocada pela janela ao redor do alvo. */
  replaced: boolean
}

function isStale(room: RoomKey, sameSession: () => boolean, epoch: number): boolean {
  return !sameSession() || !isChatRoomOpen(room) || useChatWindowStore.getState().epochOf(room) !== epoch
}

function hasMessage(room: RoomKey, messageId: string): boolean {
  return (useChatStore.getState().messagesByRoom[room] ?? []).some((m) => m.id === messageId)
}

function applyRoomMessages(room: RoomKey, messages: Message[], hasOlder?: boolean): void {
  useChatStore.setState((state) => ({
    messagesByRoom: { ...state.messagesByRoom, [room]: messages },
    hasMoreByRoom:
      hasOlder === undefined ? state.hasMoreByRoom : { ...state.hasMoreByRoom, [room]: hasOlder }
  }))
}

/**
 * Pula para qualquer mensagem da sala (fixada, resposta, busca) em 1 requisição
 * com `?around=<messageId>`. Se ela já estiver na lista em memória, não faz
 * nenhuma requisição.
 */
export async function jumpToRoomMessage(
  room: RoomKey,
  messageId: string
): Promise<JumpToMessageResult> {
  if (hasMessage(room, messageId)) return { found: true, replaced: false }
  const epoch = useChatWindowStore.getState().bumpEpoch(room)
  const sameSession = sessionGuard()
  try {
    const page = await fetchRoomMessages(room, { around: messageId })
    if (isStale(room, sameSession, epoch)) return { found: false, replaced: false }
    const current = useChatStore.getState().messagesByRoom[room] ?? []
    const window = analyzeAroundWindow({
      page,
      targetId: messageId,
      current,
      currentlyDetached: useChatWindowStore.getState().isDetached(room)
    })
    if (!window.found) return { found: false, replaced: false }
    applyRoomMessages(room, window.messages, window.hasOlder)
    useChatWindowStore.getState().setDetached(room, window.detached)
    return { found: true, replaced: window.replaced }
  } catch (err) {
    console.error(`[chatRoomNavigation] jumpToRoomMessage ${room} failed:`, err)
    return { found: false, replaced: false }
  }
}

/**
 * Carrega mensagens mais novas a partir do fim da janela histórica (`?after=`),
 * reconectando a sala ao presente assim que a página vier incompleta.
 */
export async function loadNewerInRoom(room: RoomKey): Promise<void> {
  const windowStore = useChatWindowStore.getState()
  if (!windowStore.isDetached(room)) return
  const newest = (useChatStore.getState().messagesByRoom[room] ?? []).at(-1)
  if (!newest) return
  const epoch = windowStore.epochOf(room)
  const sameSession = sessionGuard()
  try {
    const page = await fetchRoomMessages(room, { after: newest.id })
    if (isStale(room, sameSession, epoch)) return
    const current = useChatStore.getState().messagesByRoom[room] ?? []
    const next = applyNewerPage(current, page)
    applyRoomMessages(room, next.messages)
    useChatWindowStore.getState().setDetached(room, next.detached)
  } catch (err) {
    console.error(`[chatRoomNavigation] loadNewerInRoom ${room} failed:`, err)
  }
}

/**
 * Volta ao presente (última mensagem da sala). Sempre incrementa a época da
 * sala para cancelar qualquer `loadOlder` em voo; quando a sala estava em modo
 * histórico (`detached`), recarrega a última página do servidor e devolve true.
 */
export async function returnRoomToPresent(room: RoomKey): Promise<boolean> {
  const wasDetached = useChatWindowStore.getState().isDetached(room)
  const epoch = useChatWindowStore.getState().bumpEpoch(room)
  if (!wasDetached) return false
  const sameSession = sessionGuard()
  try {
    const latest = await fetchRoomMessages(room)
    if (isStale(room, sameSession, epoch)) return false
    const next = presentPageResult(latest)
    applyRoomMessages(room, next.messages, next.hasOlder)
    useChatWindowStore.getState().setDetached(room, false)
    return true
  } catch (err) {
    console.error(`[chatRoomNavigation] returnRoomToPresent ${room} failed:`, err)
    return false
  }
}

/**
 * Coloca a mensagem recém-enviada na sala aberta. Se a pessoa estava lendo o
 * passado (`detached`), recarrega o presente junto com a mensagem enviada.
 */
export async function placeSentMessageInRoom(room: RoomKey, msg: Message): Promise<void> {
  if (!useChatWindowStore.getState().isDetached(room)) {
    useChatStore.setState((state) =>
      state.messagesByRoom[room]
        ? {
            messagesByRoom: {
              ...state.messagesByRoom,
              [room]: mergeMessages(state.messagesByRoom[room], [msg])
            }
          }
        : {}
    )
    return
  }
  const latest = await fetchRoomMessages(room)
  const next = presentPageResult(latest)
  useChatWindowStore.getState().clearRoom(room)
  applyRoomMessages(room, mergeMessages(next.messages, [msg]), next.hasOlder)
}
