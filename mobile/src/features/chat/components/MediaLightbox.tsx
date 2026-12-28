import { useState } from 'react'
import { Modal, StyleSheet } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { spacing } from '../../../shared/theme/tokens'
import { ToastHost } from '../../../shared/ui/ToastHost'
import { useLayoutSize } from '../hooks/useLayoutSize'
import { LightboxPage, type LightboxImage } from './lightbox/LightboxPage'
import { LightboxTopBar } from './lightbox/LightboxTopBar'

export type { LightboxImage }

interface MediaLightboxProps {
  /** As imagens da mensagem: arrastar para o lado passa de uma para a outra. */
  images: LightboxImage[]
  initialIndex?: number
  /** false: só ver, sem copiar, salvar nem compartilhar (a prova de um registro da moderação). */
  fileActions?: boolean
  onClose: () => void
}

/**
 * Imagem em tela cheia: pinça, arraste, duplo toque e a barra dão zoom. Em 1x, arrastar para o lado troca de
 * imagem e para cima ou para baixo fecha; tocar nela, o X e o botão voltar do Android também fecham.
 */
export function MediaLightbox({ images, initialIndex = 0, fileActions, onClose }: MediaLightboxProps) {
  const { size: view, onLayout } = useLayoutSize()
  const { top } = useSafeAreaInsets()
  const [index, setIndex] = useState(initialIndex)
  const image = images[index]
  if (!image) return null
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      {/* No Android o Modal fica fora da raiz do app: precisa da própria raiz de gestos (e do próprio aviso). */}
      <GestureHandlerRootView style={styles.fill} onLayout={onLayout}>
        <LightboxPage
          key={image.file.id}
          image={image}
          view={view}
          neighbors={{ prev: index > 0, next: index < images.length - 1 }}
          onSwipe={(step) => setIndex((i) => i + step)}
          onClose={onClose}
        />
        <LightboxTopBar key={`acoes-${image.file.id}`} file={image.file} position={index + 1} total={images.length} fileActions={fileActions} top={Math.max(top, spacing.md)} onClose={onClose} />
        <ToastHost />
      </GestureHandlerRootView>
    </Modal>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1 }
})
