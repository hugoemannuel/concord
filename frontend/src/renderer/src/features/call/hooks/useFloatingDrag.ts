import { useEffect, useRef, useState, type PointerEvent, type RefObject } from 'react'
import { clampMiniPlayer, MiniPlayerGesture, type MiniPlayerOffset } from '../lib/miniPlayerPosition'
import { readAppViewport, useAppViewport } from './useAppViewport'

interface Size {
  width: number
  height: number
}

interface FloatingDrag {
  /** Quem se move: mede o tamanho de verdade para não sair da tela. */
  ref: RefObject<HTMLDivElement | null>
  /** Onde desenhar (distância da direita e de baixo), já dentro da janela. */
  shown: MiniPlayerOffset
  dragging: boolean
  /** Vai em quem segura o arrasto: o cartão inteiro ou só o cabeçalho. */
  handlers: Record<
    'onPointerDown' | 'onPointerMove' | 'onPointerUp' | 'onPointerCancel' | 'onLostPointerCapture',
    (e: PointerEvent<HTMLElement>) => void
  >
  /** Põe em outro lugar (a caixa mudou de tamanho); `keep` guarda a posição. */
  place: (offset: MiniPlayerOffset, keep: boolean) => void
  /** No click: true = clique de verdade; false = era o fim de um arrasto. */
  takeClick: () => boolean
}

function sizeOf(el: HTMLElement | null, fallback: Size): Size {
  return el && el.offsetWidth > 0 ? { width: el.offsetWidth, height: el.offsetHeight } : fallback
}

/** Cartão que flutua sobre o app e a pessoa arrasta; a posição fica guardada. */
export function useFloatingDrag(options: {
  visible: boolean
  /** Tamanho no render, antes de medir. */
  size: Size
  load: () => MiniPlayerOffset
  save: (offset: MiniPlayerOffset) => void
}): FloatingDrag {
  const { visible, size, load, save } = options
  const ref = useRef<HTMLDivElement>(null)
  const [gesture] = useState(() => new MiniPlayerGesture())
  const [offset, setOffset] = useState(load)
  // Janela redimensionada: a posição salva é reencaixada para continuar à vista.
  const viewport = useAppViewport()
  const [dragging, setDragging] = useState(false)

  // Sumiu no meio do arrasto: o cursor não pode ficar preso em "grabbing"
  // (ajuste no render, como pede o React).
  const [wasVisible, setWasVisible] = useState(visible)
  if (wasVisible !== visible) {
    setWasVisible(visible)
    if (!visible) setDragging(false)
  }

  // ...e o arrasto em andamento é solto, guardando onde parou (também ao desmontar).
  useEffect(() => {
    const finish = (): void => {
      const last = gesture.end()
      if (last) save(last)
    }
    if (!visible) finish()
    return finish
  }, [gesture, visible, save])

  const shown = clampMiniPlayer(offset, size, viewport)
  const fit = (next: MiniPlayerOffset): MiniPlayerOffset =>
    clampMiniPlayer(next, sizeOf(ref.current, size), readAppViewport())

  const onPointerDown = (e: PointerEvent<HTMLElement>): void => {
    if (e.button !== 0) return
    gesture.down(e.pointerId, e.clientX, e.clientY, shown)
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  const onPointerMove = (e: PointerEvent<HTMLElement>): void => {
    const next = gesture.move(e.pointerId, e.clientX, e.clientY, fit)
    if (!next) return
    setDragging(true)
    setOffset(next)
  }

  // pointerup, pointercancel ou captura perdida.
  const onPointerEnd = (e: PointerEvent<HTMLElement>): void => {
    const final = gesture.end(e.pointerId)
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
    setDragging(false)
    if (!final) return
    setOffset(final)
    save(final)
  }

  return {
    ref,
    shown,
    dragging,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: onPointerEnd,
      onPointerCancel: onPointerEnd,
      onLostPointerCapture: onPointerEnd
    },
    place: (next, keep) => {
      setOffset(next)
      if (keep) save(next)
    },
    takeClick: () => gesture.takeClick()
  }
}
