import { useEffect, useRef } from 'react'
import { inBackground } from '../../../../../shared/windowActivity'
import { useWindowActivityStore } from '../../../shared/store/windowActivityStore'
import { attachVideoStream, shouldRenderVideo, syncVideoPlayback } from '../lib/liveVideo'
import { showNativePreview } from '../lib/nativeLivePreview'
import { useCallStore } from '../store/callStore'
import LiveVideoExtras from './LiveVideoExtras'

// Só os botões de zoom animam: no gesto o hook zera a duração inline.
const ZOOM_MOTION =
  'will-change-transform motion-safe:transition-transform motion-safe:duration-150 motion-safe:ease-out'

/** O <video> de uma câmera ou live, preenchendo o tile (o pai é `relative`). */
export default function VideoFill({
  stream,
  fit,
  mirror,
  square,
  onAspect,
  videoRef
}: {
  stream: MediaStream
  fit: 'cover' | 'contain'
  mirror?: boolean
  /** Sem cantos arredondados (tela cheia). */
  square?: boolean
  /** Proporção (largura/altura) do vídeo assim que ela é conhecida/muda. */
  onAspect?: (aspect: number) => void
  /** Zoom da live: o <video> vai neste ref (recebe o transform) e anima os botões de zoom. */
  videoRef?: React.RefObject<HTMLVideoElement | null>
}): React.JSX.Element {
  const ownRef = useRef<HTMLVideoElement | null>(null)
  const ref = videoRef ?? ownRef
  const isLocalScreen = useCallStore((s) => s.localScreenStream === stream)
  const active = useWindowActivityStore((s) =>
    shouldRenderVideo(isLocalScreen, inBackground(s.activity))
  )

  useEffect(() => {
    const el = ref.current
    return el ? attachVideoStream(el, stream) : undefined
  }, [ref, stream])

  useEffect(() => {
    const el = ref.current
    if (el) syncVideoPlayback(el, active)
  }, [ref, stream, active])

  // A minha live nativa: o motor só manda as imagens da prévia com ela à vista.
  useEffect(() => {
    const el = ref.current
    return el && active ? showNativePreview(el, stream) : undefined
  }, [ref, stream, active])

  useEffect(() => {
    const el = ref.current
    if (!el || !onAspect) return
    const report = (): void => {
      if (el.videoWidth > 0 && el.videoHeight > 0) onAspect(el.videoWidth / el.videoHeight)
    }
    el.addEventListener('loadedmetadata', report)
    el.addEventListener('resize', report)
    report()
    return () => {
      el.removeEventListener('loadedmetadata', report)
      el.removeEventListener('resize', report)
    }
  }, [ref, onAspect])

  return (
    <>
      <video
        ref={ref}
        autoPlay={active}
        playsInline
        muted
        className={`absolute inset-0 h-full w-full ${square ? '' : 'rounded-xl'} ${
          fit === 'contain' ? 'bg-black object-contain' : 'object-cover'
        } ${mirror ? '-scale-x-100' : ''} ${videoRef ? ZOOM_MOTION : ''}`}
      />
      <LiveVideoExtras stream={stream} videoRef={ref} />
    </>
  )
}
