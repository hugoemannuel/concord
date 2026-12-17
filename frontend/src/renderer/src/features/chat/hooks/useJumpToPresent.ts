import { useRef, useState } from 'react'
import type { Message } from '../api/messages'
import {
  advanceRoomJump,
  countNewSince,
  followRoomJump,
  JUMP_INITIAL,
  jumpBadgeCount,
  jumpOf,
  showJump,
  type RoomJump
} from '../lib/jumpToPresent'

/**
 * Estado do botão "voltar às mensagens recentes": diz se ele aparece (longe do
 * fim, em modo janela histórica ou com mensagens novas embaixo) e quantas
 * mensagens novas chegaram.
 *
 * O estado é por sala (o ServerView reaproveita o ChatPane entre canais): ao
 * trocar de sala o que sobrou da anterior é descartado.
 */
export function useJumpToPresent({
  room,
  messages,
  selfId,
  detached,
  detachedMissedCount
}: {
  room: string
  messages: Message[]
  selfId: string | undefined
  /** Sala vendo janela histórica (mensagens mais novas ainda no servidor). */
  detached: boolean
  /** Mensagens ao vivo recebidas pelo WS enquanto a sala está no passado. */
  detachedMissedCount: number
}): {
  visible: boolean
  newCount: number
  /** Chamar a cada scroll da lista; `following`: ela está grudada no fim (useStickToBottom). */
  onScroll: (el: HTMLElement, following: boolean) => void
  /** Limpa a marca local ao iniciar a volta para o presente. */
  clearJumpState: () => void
} {
  const [state, setState] = useState<RoomJump>({ room, jump: JUMP_INITIAL })
  const lastScrollTop = useRef(0)
  const jump = jumpOf(state, room)
  const latestCreatedAt = messages.at(-1)?.created_at ?? null

  const onScroll = (el: HTMLElement, following: boolean): void => {
    const prevTop = lastScrollTop.current
    lastScrollTop.current = el.scrollTop
    setState((prev) =>
      following
        ? followRoomJump(prev, room)
        : advanceRoomJump(prev, room, el, prevTop, latestCreatedAt)
    )
  }

  const clearJumpState = (): void => {
    setState({ room, jump: JUMP_INITIAL })
  }

  const inListNew = countNewSince(messages, jump.leftAt, selfId)
  const newCount = jumpBadgeCount(inListNew, detached, detachedMissedCount)
  return {
    visible: showJump(jump.far, newCount, detached),
    newCount,
    onScroll,
    clearJumpState
  }
}
