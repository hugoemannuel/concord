import { useEffect, useReducer, useRef } from 'react'
import { INITIAL_PLAYER, keyAction, playerReducer, tapAction, type PlayerAction, type PlayerState } from '../lib/player'

/** Quanto segurar para virar pausa em vez de toque. */
const HOLD_MS = 220
/** O que é clicável dentro da tela não avança a história. */
const CONTROLS = 'button, a, input'

interface StageHandlers {
  onPointerDown: (e: React.PointerEvent<HTMLElement>) => void
  onPointerUp: (e: React.PointerEvent<HTMLElement>) => void
  onPointerCancel: () => void
  onPointerLeave: () => void
}

interface StoryPlayer {
  state: PlayerState
  /** A história está andando agora. */
  running: boolean
  act: (action: PlayerAction) => void
  onKeyDown: (e: React.KeyboardEvent) => void
  stage: StageHandlers
}

const isControl = (target: EventTarget): boolean => target instanceof Element && target.closest(CONTROLS) !== null

/** Segurar pausa; soltar rápido avança (ou volta, no terço da esquerda). */
function useStageGestures(held: boolean, act: (action: PlayerAction) => void): StageHandlers {
  const timer = useRef(0)
  const pressed = useRef(false)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const cancel = (): void => {
    window.clearTimeout(timer.current)
    pressed.current = false
    if (held) act('release')
  }
  return {
    onPointerDown: (e) => {
      if (e.button !== 0 || isControl(e.target)) return
      pressed.current = true
      timer.current = window.setTimeout(() => act('hold'), HOLD_MS)
    },
    onPointerUp: (e) => {
      const tapped = pressed.current && !held
      cancel()
      if (!tapped) return
      const box = e.currentTarget.getBoundingClientRect()
      act(tapAction(e.clientX, box.left, box.width))
    },
    onPointerCancel: cancel,
    onPointerLeave: cancel
  }
}

export function useStoryPlayer(count: number, start = 0): StoryPlayer {
  const [state, act] = useReducer(playerReducer, count, (n) => ({ ...INITIAL_PLAYER(n), index: Math.min(start, n - 1) }))
  const stage = useStageGestures(state.held, act)

  // Trocou de janela ou de aba: a história espera.
  useEffect(() => {
    const onHide = (): void => act(document.hidden ? 'hold' : 'release')
    document.addEventListener('visibilitychange', onHide)
    return () => document.removeEventListener('visibilitychange', onHide)
  }, [])

  const onKeyDown = (e: React.KeyboardEvent): void => {
    const action = keyAction(e.key, isControl(e.target))
    if (!action) return
    e.preventDefault()
    e.stopPropagation()
    act(action)
  }
  return { state, running: !state.paused && !state.held, act, onKeyDown, stage }
}
