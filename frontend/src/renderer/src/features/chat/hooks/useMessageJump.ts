import { useEffect, useRef, useState } from 'react'
import { showToast } from '../../../shared/store/toastStore'
import { jumpScrollBehavior } from '../lib/jumpToPresent'
import { JUMP_HIGHLIGHT_MS, scrollMessageIntoView } from '../lib/scrollAnchor'
import { distanceFromBottom } from '../lib/stickToBottom'
import { jumpToRoomMessage, returnRoomToPresent } from '../store/chatRoomNavigation'
import { useJumpRequests } from './useJumpRequests'

const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false)

function afterPaint(fn: () => void): void {
  requestAnimationFrame(() => requestAnimationFrame(fn))
}

function presentScrollBehavior(el: HTMLElement | null): ScrollBehavior {
  if (!el) return 'auto'
  return jumpScrollBehavior(prefersReducedMotion(), distanceFromBottom(el), el.clientHeight)
}

function findMessageNode(scroller: HTMLElement | null, messageId: string): HTMLElement | null {
  const node = document.getElementById(`msg-${messageId}`)
  return node && scroller?.contains(node) ? node : null
}

/**
 * Navegação da sala para uma mensagem específica (fixada, resposta, busca) e
 * volta garantida para a última mensagem (recarregando o presente quando a
 * lista está numa janela histórica).
 */
export function useMessageJump({
  room,
  roomRef,
  loading,
  scrollRef,
  onLeaveBottom,
  cancelOlderAnchor,
  clearJumpState,
  snapToBottom
}: {
  room: string
  roomRef: React.RefObject<string>
  loading: boolean
  scrollRef: React.RefObject<HTMLDivElement | null>
  onLeaveBottom: () => void
  cancelOlderAnchor: () => void
  clearJumpState: () => void
  snapToBottom: (behavior?: ScrollBehavior) => void
}): {
  highlightedId: string | null
  handleJumpToMessage: (messageId: string) => Promise<void>
  handleReturnToPresent: () => Promise<void>
} {
  const [highlightedId, setHighlightedId] = useState<string | null>(null)
  const highlightTimer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(highlightTimer.current), [])

  const pulseHighlight = (messageId: string): void => {
    window.clearTimeout(highlightTimer.current)
    setHighlightedId(null)
    requestAnimationFrame(() => setHighlightedId(messageId))
    highlightTimer.current = window.setTimeout(() => {
      setHighlightedId((current) => (current === messageId ? null : current))
    }, JUMP_HIGHLIGHT_MS + 100)
  }

  const focusMessage = (node: HTMLElement, messageId: string, instant: boolean): void => {
    const scroller = scrollRef.current
    if (!scroller) return
    cancelOlderAnchor()
    onLeaveBottom()
    scrollMessageIntoView(scroller, node, { instant, reducedMotion: prefersReducedMotion() })
    pulseHighlight(messageId)
  }

  const showAfterLoading = (messageId: string, found: boolean, instant: boolean): void => {
    if (!found) {
      showToast.info('Não encontrei essa mensagem: ela pode ter sido apagada ou ser antiga demais.')
      return
    }
    afterPaint(() => {
      const node = findMessageNode(scrollRef.current, messageId)
      if (node) focusMessage(node, messageId, instant)
    })
  }

  const handleJumpToMessage = async (messageId: string): Promise<void> => {
    const el = findMessageNode(scrollRef.current, messageId)
    if (el) {
      focusMessage(el, messageId, false)
      return
    }
    const startedRoom = room
    cancelOlderAnchor()
    onLeaveBottom()
    const result = await jumpToRoomMessage(startedRoom, messageId)
    if (roomRef.current === startedRoom) showAfterLoading(messageId, result.found, result.replaced)
  }

  const handleReturnToPresent = async (): Promise<void> => {
    const startedRoom = room
    cancelOlderAnchor()
    clearJumpState()
    const reloaded = await returnRoomToPresent(startedRoom)
    if (roomRef.current !== startedRoom) return
    if (reloaded) {
      afterPaint(() => snapToBottom('auto'))
      return
    }
    snapToBottom(presentScrollBehavior(scrollRef.current))
  }

  useJumpRequests({
    room,
    loading,
    onJump: (messageId) => void handleJumpToMessage(messageId)
  })

  return { highlightedId, handleJumpToMessage, handleReturnToPresent }
}
