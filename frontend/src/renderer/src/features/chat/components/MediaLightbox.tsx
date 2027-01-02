import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useImageZoom } from '../../../shared/hooks/useImageZoom'
import { IDENTITY } from '../../../shared/lib/zoom/imageZoom'
import { ZOOM_STEP, zoomImageClass, zoomTransform } from '../../../shared/lib/zoom/zoomInput'
import ZoomControls from '../../../shared/ui/ZoomControls'
import IconButton from '../../../shared/ui/IconButton'
import { DownloadIcon } from '../../../shared/ui/icons'

// Fixo: o hook escreve o transform direto no <img>, e o React não o sobrescreve num re-render.
const INITIAL_STYLE = { transform: zoomTransform(IDENTITY) }
// Clique, arraste e duplo clique nos controles não chegam ao palco (que fecharia ou daria zoom).
const stop = (e: React.SyntheticEvent): void => e.stopPropagation()

/**
 * Imagem em tamanho grande; fecha com Esc ou clique fora dela. Roda, pinça, arraste,
 * duplo clique, a barra de zoom e as teclas + − 0 e setas dão zoom e movem.
 */
function MediaLightbox({
  src,
  alt,
  onClose,
  onContextMenu,
  onDownload
}: {
  src: string
  alt: string
  onClose: () => void
  onContextMenu?: (e: React.MouseEvent) => void
  onDownload?: () => void
}): React.JSX.Element {
  const stageRef = useRef<HTMLDivElement>(null)
  const imgRef = useRef<HTMLImageElement>(null)
  const zoom = useImageZoom({ stage: stageRef, image: imgRef })

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  // Soltar o arraste fora da imagem não conta como "clique fora".
  const onBackdropClick = (): void => {
    if (!zoom.wasDrag()) onClose()
  }

  return createPortal(
    <div
      ref={stageRef}
      role="dialog"
      aria-label={alt}
      className="fixed inset-0 z-[60] flex touch-none select-none overscroll-contain items-center justify-center overflow-hidden bg-black/80"
      onClick={onBackdropClick}
      onContextMenu={onContextMenu}
      {...zoom.handlers}
    >
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        draggable={false}
        onClick={(e) => e.stopPropagation()}
        onDoubleClick={zoom.toggleAt}
        style={INITIAL_STYLE}
        className={`max-h-[calc(100dvh-8rem)] max-w-[90vw] rounded-md object-contain shadow-2xl will-change-transform ${zoomImageClass(zoom.limit !== 'min', zoom.dragging)}`}
      />
      {onDownload && (
        <div
          className="absolute right-[max(1rem,env(safe-area-inset-right))] top-[max(1rem,env(safe-area-inset-top))] rounded-lg bg-black/70 p-1 shadow-lg"
          onClick={stop}
          onPointerDown={stop}
          onDoubleClick={stop}
        >
          <IconButton
            icon={DownloadIcon}
            label="Baixar imagem"
            size="lg"
            className="on-media text-white hover:bg-white/15 hover:text-white"
            onClick={onDownload}
          />
        </div>
      )}
      <ZoomControls
        limit={zoom.limit}
        onZoomOut={() => zoom.zoomBy(1 / ZOOM_STEP)}
        onZoomIn={() => zoom.zoomBy(ZOOM_STEP)}
      />
    </div>,
    document.body
  )
}

export default MediaLightbox
