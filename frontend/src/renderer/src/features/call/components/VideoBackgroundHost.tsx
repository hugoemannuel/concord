import { lazy } from 'react'
import { LazyMount } from '../../../shared/ui/LazyView'
import { useVideoModalStore } from '../store/videoModalStore'

const VideoBackgroundModal = lazy(() => import('./VideoBackgroundModal'))

/** Carrega o modal de fundo/prévia de vídeo sob demanda ao abrir. */
function VideoBackgroundHost(): React.JSX.Element {
  const open = useVideoModalStore((s) => Boolean(s.mode))
  return (
    <LazyMount when={open}>
      <VideoBackgroundModal />
    </LazyMount>
  )
}

export default VideoBackgroundHost
