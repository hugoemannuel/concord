import { useEffect, useEffectEvent, useRef, type RefObject } from 'react'
import { useImageZoom, type ImageZoom } from '../../../shared/hooks/useImageZoom'
import { ZOOM_STEP, type ZoomLimit } from '../../../shared/lib/zoom/zoomInput'
import { liveZoomClass, liveZoomEnabled, type LiveZoomMode } from '../lib/liveZoom'
import { useAnnotationStore } from '../store/annotationStore'

export interface LiveZoom {
  /** Vai no <video>, que recebe o transform; sem zoom (câmera, minha tela), nada. */
  videoRef?: RefObject<HTMLVideoElement | null>
  enabled: boolean
  /** Ampliada (> 1x): esconde as anotações e deixa a barra de zoom à vista. */
  zoomed: boolean
  limit: ZoomLimit
  zoomIn: () => void
  zoomOut: () => void
  reset: () => void
  /** Classes do tile (toque, cursor). */
  className: string
  handlers: ImageZoom['handlers']
  /** Ampliada, o duplo clique volta para a imagem inteira; senão segue (tela cheia). */
  onDoubleClick: (e: React.MouseEvent) => void
}

/**
 * Zoom na live assistida: roda/pinça do trackpad, pinça e arraste no tile (o
 * palco), botões − + e restaurar. Volta para 1x ao trocar de live, entrar ou
 * sair da tela cheia e ao desligar (ex.: começou a desenhar).
 */
export function useLiveZoom(input: {
  stage: RefObject<HTMLElement | null>
  mode: LiveZoomMode
  userId: string
  stream: MediaStream | null
  inFullscreen: boolean
  onDoubleClick?: (e: React.MouseEvent) => void
}): LiveZoom {
  const { stage, mode, userId, stream, inFullscreen } = input
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const drawing = useAnnotationStore((s) => Boolean(s.drawingActive[userId]))
  const hasVideo = stream !== null
  const enabled = liveZoomEnabled({ mode, inFullscreen, hasVideo, drawing })
  const zoom = useImageZoom({ stage, image: videoRef }, { scope: 'element', enabled })
  const zoomed = zoom.limit !== 'min'

  const resetNow = useEffectEvent(() => zoom.reset())
  useEffect(() => resetNow(), [enabled, stream, inFullscreen])

  const onDoubleClick = (e: React.MouseEvent): void => {
    if (!zoomed) return input.onDoubleClick?.(e)
    e.stopPropagation()
    zoom.reset()
  }

  return {
    videoRef: mode === 'off' ? undefined : videoRef,
    enabled,
    zoomed,
    limit: zoom.limit,
    zoomIn: () => zoom.zoomBy(ZOOM_STEP),
    zoomOut: () => zoom.zoomBy(1 / ZOOM_STEP),
    reset: zoom.reset,
    className: liveZoomClass(enabled, zoomed, zoom.dragging),
    handlers: zoom.handlers,
    onDoubleClick
  }
}
