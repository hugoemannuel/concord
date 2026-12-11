import { useEffect, useEffectEvent, useRef, useState, type RefObject } from 'react'
import { IDENTITY, toggleZoom, zoomAt, type Point, type ZoomView } from '../lib/zoom/imageZoom'
import {
  CENTER,
  IDLE_DRAG,
  elementBounds,
  fromCenter,
  pointerDown,
  pointerMove,
  pointerUp,
  stageRect,
  startsGesture,
  viewForKey,
  wheelScale,
  zoomLimit,
  zoomTransform,
  type ZoomLimit
} from '../lib/zoom/zoomInput'

/** Onde o hook escuta e escreve: o palco (eventos) e a imagem (transform). */
export interface ZoomTargets {
  stage: RefObject<HTMLElement | null>
  image: RefObject<HTMLImageElement | HTMLVideoElement | null>
}

/**
 * 'window' (padrão, lightbox): o palco é a janela toda e as teclas + − 0 e setas
 * valem na janela. 'element' (live): o palco é um pedaço da página; sem teclas
 * globais (+ e − são de outras coisas na chamada) e o ponteiro fica preso ao palco
 * durante o gesto, para soltar fora dele não deixar o arraste pendurado.
 */
export type ZoomScope = 'window' | 'element'

export interface ZoomOptions {
  scope?: ZoomScope
  /** Desligado: sem roda, teclas nem gestos (a vista fica como está; use `reset`). */
  enabled?: boolean
}

export interface ImageZoom {
  /** Em que ponta a escala está (desativa os botões − e +); muda só nas pontas. */
  limit: ZoomLimit
  dragging: boolean
  zoomBy: (factor: number) => void
  /** Volta para a imagem inteira (1x, no centro). */
  reset: () => void
  /** Duplo clique: amplia 2x no ponto ou volta para a imagem inteira. */
  toggleAt: (e: React.MouseEvent) => void
  /** true se o último gesto arrastou ou pinçou (o clique que vem depois dele não fecha). */
  wasDrag: () => boolean
  handlers: {
    onPointerDown: (e: React.PointerEvent) => void
    onPointerMove: (e: React.PointerEvent) => void
    onPointerUp: (e: React.PointerEvent) => void
    onPointerCancel: (e: React.PointerEvent) => void
  }
}

/**
 * Zoom de imagem ou vídeo (lightbox do chat, live assistida): roda/pinça do
 * trackpad, arraste e pinça com ponteiros, duplo clique, teclado e botões. A
 * vista mora num ref, e o transform vai direto no DOM, uma vez por frame:
 * arrastar não re-renderiza o React. O state só muda quando o cursor ou um botão
 * muda (começo/fim do gesto, 1x, 5x). Só ações discretas (botões, teclas, duplo
 * clique) animam; roda e dedos seguem sem atraso.
 */
export function useImageZoom(targets: ZoomTargets, options: ZoomOptions = {}): ImageZoom {
  const { stage, image } = targets
  const { scope = 'window', enabled = true } = options
  const [limit, setLimit] = useState<ZoomLimit>('min')
  const [dragging, setDragging] = useState(false)
  const view = useRef<ZoomView>(IDENTITY)
  const frame = useRef(0)
  const smooth = useRef(false)
  const drag = useRef(IDLE_DRAG)

  const area = (): ReturnType<typeof stageRect> => stageRect(stage.current, window)
  const point = (e: { clientX: number; clientY: number }): Point => fromCenter(e, area())
  const bounds = (): ReturnType<typeof elementBounds> => elementBounds(image.current, area())

  const paint = (): void => {
    frame.current = 0
    const style = image.current?.style
    // Sem a duração inline vale a da classe (e o motion-safe dela).
    style?.setProperty('transition-duration', smooth.current ? '' : '0s')
    style?.setProperty('transform', zoomTransform(view.current))
  }

  const apply = (next: ZoomView, animate = false): void => {
    view.current = next
    smooth.current = animate
    setLimit(zoomLimit(next.scale))
    if (!frame.current) frame.current = requestAnimationFrame(paint)
  }

  // Não passivo: o preventDefault segura o zoom/rolagem da página na pinça do trackpad.
  const onWheel = useEffectEvent((e: WheelEvent) => {
    e.preventDefault()
    const scale = wheelScale(view.current.scale, e)
    apply(zoomAt(view.current, scale, point(e), bounds()))
  })

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    const next = viewForKey(view.current, e, bounds())
    if (!next) return
    e.preventDefault()
    apply(next, true)
  })

  useEffect(() => {
    const el = stage.current
    if (!el || !enabled) return
    const wheel = (e: WheelEvent): void => onWheel(e)
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  }, [stage, enabled])

  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  useEffect(() => {
    if (!enabled || scope !== 'window') return
    const key = (e: KeyboardEvent): void => onKey(e)
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [enabled, scope])

  const onPointerDown = (e: React.PointerEvent): void => {
    if (!startsGesture(e, enabled)) return
    if (scope === 'element') e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = pointerDown(drag.current, e.pointerId, point(e), view.current)
    setDragging(true)
  }

  const onPointerMove = (e: React.PointerEvent): void => {
    const next = pointerMove(drag.current, e.pointerId, point(e), bounds())
    if (!next) return
    drag.current = next.state
    apply(next.view)
  }

  const onPointerUp = (e: React.PointerEvent): void => {
    drag.current = pointerUp(drag.current, e.pointerId, view.current)
    setDragging(drag.current.pointers.size > 0)
  }

  return {
    limit,
    dragging,
    zoomBy: (factor) =>
      apply(zoomAt(view.current, view.current.scale * factor, CENTER, bounds()), true),
    // Já inteira, não mexe no DOM (o tile chama ao montar e a cada troca de live).
    reset: () => {
      if (view.current !== IDENTITY) apply(IDENTITY, true)
    },
    toggleAt: (e) => apply(toggleZoom(view.current, point(e), bounds()), true),
    wasDrag: () => drag.current.moved,
    handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp }
  }
}
