import { useEffect } from 'react'
import { Image, Linking, Modal, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { ConfirmSheet } from '../../../shared/ui/ConfirmSheet'
import { IconButton } from '../../../shared/ui/IconButton'
import type { ViewOnceMedia } from '../../chat/api/messages'
import { useViewOnceFlow, type ViewerOutcome } from '../hooks/useViewOnceFlow'
import { confirmText } from '../lib/viewOnce'

export type { ViewerOutcome }

/** A foto em tela cheia, sem zoom nem menu; o X ou o voltar do Android fecham (e ela some). */
function PhotoStage({ src, onClose }: { src: string; onClose: () => void }) {
  const insets = useSafeAreaInsets()
  return (
    <Modal visible animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View accessibilityViewIsModal accessibilityLabel="Visualização única" style={styles.stage}>
        <Image testID="visualizacao-unica" source={{ uri: src }} style={styles.photo} resizeMode="contain" />
        <View style={[styles.close, { top: insets.top + 8, right: insets.right + 8 }]}>
          <IconButton icon="close" label="Fechar" onMedia onPress={onClose} />
        </View>
      </View>
    </Modal>
  )
}

/** Vídeo: o app não tem player próprio; abre no player do aparelho com o token curto e conta como visto. */
function VideoStage({ src, onClose }: { src: string; onClose: () => void }) {
  useEffect(() => {
    void Linking.openURL(src).finally(onClose)
  }, [src, onClose])
  return null
}

/** Confirma, abre e mostra a visualização única; avisa o resultado ao fechar. */
export function ViewOnceViewer({ media, onDone }: { media: ViewOnceMedia; onDone: (outcome: ViewerOutcome) => void }) {
  const { state, flow } = useViewOnceFlow(media.id, onDone)
  const close = () => flow?.close()
  if (state.src) return media.kind === 'image' ? <PhotoStage src={state.src} onClose={close} /> : <VideoStage src={state.src} onClose={close} />
  if (state.phase !== 'confirm' && state.phase !== 'loading') return null
  return (
    <ConfirmSheet title="Visualização única" confirmLabel="Ver" onConfirm={async () => flow?.confirm()} onClose={() => flow?.cancel()}>
      {confirmText(media.kind)}
    </ConfirmSheet>
  )
}

const styles = StyleSheet.create({
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#000' },
  photo: { width: '100%', height: '100%' },
  close: { position: 'absolute', borderRadius: 22, backgroundColor: 'rgba(0,0,0,0.6)' }
})
