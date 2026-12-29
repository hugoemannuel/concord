import { StyleSheet, View, type AccessibilityActionEvent } from 'react-native'
import { GestureDetector } from 'react-native-gesture-handler'
import Animated from 'react-native-reanimated'
import { useMediaSrc } from '../../hooks/useMediaSrc'
import { useZoomGestures } from '../../hooks/useZoomGestures'
import type { ChatFile } from '../../lib/chatFiles'
import { containSize, ZOOM_STEP } from '../../lib/imageZoom'
import type { Neighbors } from '../../lib/lightboxDrag'
import { MediaImage } from '../attachments/MediaImage'
import { ZoomBar } from '../ZoomBar'

/** Uma imagem que abre em tela cheia: o arquivo (anexo ou endereço próprio) e as dimensões, se conhecidas. */
export interface LightboxImage {
  file: ChatFile
  width?: number | null
  height?: number | null
}

const ACTIONS = [{ name: 'activate' as const }, { name: 'increment' as const }, { name: 'decrement' as const }]

interface LightboxPageProps {
  image: LightboxImage
  view: { width: number; height: number }
  neighbors: Neighbors
  onSwipe: (step: 1 | -1) => void
  onClose: () => void
}

/** Uma imagem do lightbox com os gestos dela. Trocar de imagem monta outra, sem o zoom da anterior. */
export function LightboxPage({ image, view, neighbors, onSwipe, onClose }: LightboxPageProps) {
  const media = useMediaSrc(image.file.id, image.file.src === undefined)
  const box = containSize(image.width, image.height, view.width, view.height)
  const zoom = useZoomGestures({ ...box, viewWidth: view.width, viewHeight: view.height }, { onClose, neighbors, onSwipe })
  // onAccessibilityTap só existe no iOS; no Android (TalkBack) é a ação "activate". Deslizar troca de imagem.
  const onAccessibilityAction = ({ nativeEvent: { actionName } }: AccessibilityActionEvent): void => {
    if (actionName === 'activate') onClose()
    if (actionName === 'increment' && neighbors.next) onSwipe(1)
    if (actionName === 'decrement' && neighbors.prev) onSwipe(-1)
  }
  const picture = (
    <MediaImage
      src={image.file.src ?? media.src}
      failed={media.failed}
      failedText="Não foi possível carregar a imagem."
      label={image.file.filename}
      resizeMode="contain"
      onError={media.onError}
      onRetry={media.retry}
    />
  )
  return (
    <>
      <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, zoom.backdropStyle]} />
      {media.failed ? (
        picture
      ) : (
        <GestureDetector gesture={zoom.gesture}>
          <View style={styles.fill} accessible accessibilityRole="button" accessibilityLabel="Fechar imagem" accessibilityActions={ACTIONS} onAccessibilityAction={onAccessibilityAction}>
            <Animated.View style={[styles.fill, zoom.animatedStyle]}>{picture}</Animated.View>
          </View>
        </GestureDetector>
      )}
      <ZoomBar scale={zoom.level} onZoomOut={() => zoom.zoomBy(1 / ZOOM_STEP)} onZoomIn={() => zoom.zoomBy(ZOOM_STEP)} />
    </>
  )
}

const styles = StyleSheet.create({
  backdrop: { backgroundColor: 'rgba(0,0,0,0.92)' },
  fill: { width: '100%', height: '100%' }
})
