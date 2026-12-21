import { useCallback, useEffect, useRef } from 'react'
import { realtime } from '../../../shared/api/realtime'
import { IDLE_TYPING, typingOnDone, typingOnInput, type TypingSender, type TypingSignal } from '../lib/typing'

function sendSignal(room: string | null, signal: TypingSignal): void {
  if (room && signal) realtime.sendEvent(signal === 'typing' ? 'typing' : 'typing:stop', { room })
}

/** Avisa a sala que estou digitando, como no desktop: na primeira tecla e no máximo a cada 3 s; campo vazio, envio ou sair mandam stop. Sem sala (post de fórum que ainda não existe), ninguém é avisado. */
export function useTypingSender(room: string | null): { onDraftChange: (text: string) => void; onSent: () => void } {
  const state = useRef<TypingSender>(IDLE_TYPING)
  useEffect(
    () => () => {
      sendSignal(room, typingOnDone(state.current).signal)
      state.current = IDLE_TYPING
    },
    [room]
  )
  const onDraftChange = useCallback(
    (text: string) => {
      const next = typingOnInput(state.current, text, Date.now())
      state.current = next.state
      sendSignal(room, next.signal)
    },
    [room]
  )
  const onSent = useCallback(() => {
    sendSignal(room, typingOnDone(state.current).signal)
    state.current = IDLE_TYPING
  }, [room])
  return { onDraftChange, onSent }
}
