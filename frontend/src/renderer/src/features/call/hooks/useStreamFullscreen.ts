import { useCallback, useEffect, useRef, useState } from 'react'
import {
  enterFullscreen,
  exitFullscreen,
  fullscreenElement,
  onFullscreenChange
} from '../lib/streamFullscreen'

/**
 * Tela cheia de verdade num elemento que envolve o vídeo e os controles (no
 * iPhone, o elemento cobrindo a janela). `enabled` falso (parou de assistir, a
 * transmissão acabou) sai da tela cheia; desmontar também.
 */
export function useStreamFullscreen(enabled: boolean): {
  ref: React.RefObject<HTMLDivElement | null>
  active: boolean
  toggle: () => void
} {
  const ref = useRef<HTMLDivElement | null>(null)
  const [fullscreen, setFullscreen] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const stop = onFullscreenChange(() => setFullscreen(fullscreenElement() === el))
    return () => {
      stop()
      exitFullscreen(el)
    }
  }, [])

  useEffect(() => {
    if (!enabled && ref.current) exitFullscreen(ref.current)
  }, [enabled])

  const toggle = useCallback(() => {
    const el = ref.current
    if (!el) return
    if (fullscreenElement() === el) exitFullscreen(el)
    else if (enabled) enterFullscreen(el)
  }, [enabled])

  return { ref, active: enabled && fullscreen, toggle }
}
