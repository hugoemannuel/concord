import { useRef, useState } from 'react'
import { sizeKeyStep } from '../lib/liveSize'
import { loadMiniPlayerOffset, saveMiniPlayerOffset } from '../lib/miniPlayerPosition'
import {
  growMini,
  MINI_DEFAULT_WIDTH,
  MINI_STEP,
  miniGrip,
  miniSize,
  miniWidth,
  miniWidthRange,
  resizeMini,
  type MiniBox,
  type MiniGrip
} from '../lib/miniPlayerSize'
import { useLiveSizeStore } from '../store/liveSizeStore'
import { useAppViewport } from './useAppViewport'
import { useFloatingDrag } from './useFloatingDrag'
import { useResizeGesture, type ResizeActions } from './useResizeGesture'

interface MiniPlayerBox {
  drag: ReturnType<typeof useFloatingDrag>
  width: number
  resize: {
    grip: MiniGrip
    /** Tamanho de agora e o menor, em % do maior que cabe na janela. */
    percent: number
    min: number
    handlers: ReturnType<typeof useResizeGesture>
  }
}

/** Onde a miniatura da transmissão está e de que tamanho: as duas coisas ficam guardadas. */
export function useMiniPlayerBox(visible: boolean): MiniPlayerBox {
  const viewport = useAppViewport()
  const saved = useLiveSizeStore((s) => s.mini)
  const setSize = useLiveSizeStore((s) => s.setSize)
  const resetSize = useLiveSizeStore((s) => s.resetSize)
  // Arrastando a alça: a largura de agora e o canto em que ela começou.
  const [resizing, setResizing] = useState<{ width: number; grip: MiniGrip } | null>(null)
  const width = resizing?.width ?? miniWidth(saved, viewport)
  const size = miniSize(width)
  const drag = useFloatingDrag({
    visible,
    size,
    load: loadMiniPlayerOffset,
    save: saveMiniPlayerOffset
  })
  const now: MiniBox = { width, offset: drag.shown }
  const grip = resizing?.grip ?? miniGrip(drag.shown, size, viewport)
  const start = useRef({ box: now, grip })
  const range = miniWidthRange(viewport)

  const settle = (box: MiniBox): void => {
    drag.place(box.offset, true)
    setResizing(null)
  }

  const actions: ResizeActions = {
    begin: (from) => {
      const at = { box: now, grip }
      start.current = at
      return (p) => {
        const delta = { x: p.x - from.x, y: p.y - from.y }
        return resizeMini(at.box, at.grip, delta, viewport).width
      }
    },
    preview: (next) => {
      const at = start.current
      drag.place(growMini(at.box, at.grip, next, viewport).offset, false)
      setResizing({ width: next, grip: at.grip })
    },
    commit: (next) => {
      settle(growMini(now, grip, next, viewport))
      setSize('mini', next)
    },
    cancel: () => settle(start.current.box),
    reset: () => {
      settle(growMini(now, grip, MINI_DEFAULT_WIDTH, viewport))
      resetSize('mini')
    },
    keyStep: (key) => sizeKeyStep(width, key, { ...range, step: MINI_STEP })
  }
  const handlers = useResizeGesture(actions, visible)

  const percent = (px: number): number => Math.round((px / range.max) * 100)
  return {
    drag,
    width,
    resize: { grip, percent: percent(width), min: percent(range.min), handlers }
  }
}
