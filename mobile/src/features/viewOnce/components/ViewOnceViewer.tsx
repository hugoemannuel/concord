import { useEvent } from 'expo'
import { useVideoPlayer, VideoView } from 'expo-video'
import type { ReactNode } from 'react'
import { Image, Modal, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { darkColors, fontSize, spacing } from '../../../shared/theme/tokens'
import { ConfirmSheet } from '../../../shared/ui/ConfirmSheet'
import { IconButton } from '../../../shared/ui/IconButton'
import type { ViewOnceMedia } from '../../chat/api/messages'
import { useViewOnceFlow, type ViewerOutcome } from '../hooks/useViewOnceFlow'
import { confirmText } from '../lib/viewOnce'

export type { ViewerOutcome }

/** A mídia em tela cheia, sem zoom, menu nem salvar; o X ou o voltar do Android fecham (e ela some). */
function Stage({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const insets = useSafeAreaInsets()
  return (
    <Modal visible animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View accessibilityViewIsModal accessibilityLabel="Visualização única" style={styles.stage}>
        {children}
        <View style={[styles.close, { top: insets.top + 8, right: insets.right + 8 }]}>
          <IconButton icon="close" label="Fechar" onMedia onPress={onClose} />
        </View>
      </View>
    </Modal>
  )
}

/** O vídeo tocando dentro do app, com os controles do sistema (o endereço com o token nunca sai daqui). */
function StageVideo({ src }: { src: string }) {
  const player = useVideoPlayer(src, (p) => p.play())
  const { status } = useEvent(player, 'statusChange', { status: player.status })
  if (status === 'error') return <Text style={styles.failed}>Não foi possível carregar o vídeo.</Text>
  return <VideoView testID="visualizacao-unica-video" player={player} nativeControls surfaceType="textureView" allowsPictureInPicture={false} fullscreenOptions={{ enable: false }} contentFit="contain" style={styles.media} />
}

/** Confirma, abre e mostra a visualização única; avisa o resultado ao fechar. */
export function ViewOnceViewer({ media, onDone }: { media: ViewOnceMedia; onDone: (outcome: ViewerOutcome) => void }) {
  const { state, flow } = useViewOnceFlow(media.id, onDone)
  const close = () => flow?.close()
  if (state.src) {
    return (
      <Stage onClose={close}>
        {media.kind === 'image' ? <Image testID="visualizacao-unica" source={{ uri: state.src }} style={styles.media} resizeMode="contain" /> : <StageVideo src={state.src} />}
      </Stage>
    )
  }
  if (state.phase !== 'confirm' && state.phase !== 'loading') return null
  return (
    <ConfirmSheet title="Visualização única" confirmLabel="Ver" onConfirm={async () => flow?.confirm()} onClose={() => flow?.cancel()}>
      {confirmText(media.kind)}
    </ConfirmSheet>
  )
}

const styles = StyleSheet.create({
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#000' },
  media: { width: '100%', height: '100%' },
  failed: { color: darkColors.textNormal, fontSize: fontSize.md, padding: spacing.lg, textAlign: 'center' },
  close: { position: 'absolute', borderRadius: 22, backgroundColor: 'rgba(0,0,0,0.6)' }
})
