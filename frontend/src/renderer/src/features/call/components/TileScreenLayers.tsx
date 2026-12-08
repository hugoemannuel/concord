import type { CallUserInfo } from '../store/callStore'
import type { LiveZoom } from '../hooks/useLiveZoom'
import LiveZoomControls from './LiveZoomControls'
import ScreenAnnotations from './ScreenAnnotations'

/**
 * Camadas da live que dependem do zoom: as anotações (somem com a imagem
 * ampliada, onde o traço não casaria com o vídeo; desenhar desliga o zoom) e a
 * barra de zoom.
 */
export default function TileScreenLayers({
  user,
  isScreen,
  zoom
}: {
  user: CallUserInfo
  isScreen: boolean
  zoom: LiveZoom
}): React.JSX.Element {
  return (
    <>
      {isScreen && !zoom.zoomed && <ScreenAnnotations user={user} />}
      {zoom.enabled && (
        <LiveZoomControls
          limit={zoom.limit}
          onZoomIn={zoom.zoomIn}
          onZoomOut={zoom.zoomOut}
          onReset={zoom.reset}
        />
      )}
    </>
  )
}
