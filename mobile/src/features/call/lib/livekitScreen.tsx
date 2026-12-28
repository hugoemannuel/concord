import { VideoView } from '@livekit/react-native'
import { useEffect, useState } from 'react'
import type { VideoTrack } from 'livekit-client'
import { ActivityIndicator, StyleSheet, View } from 'react-native'
import { colors } from '../../../shared/theme/tokens'
import { getScreenTrack, onScreenTrack } from './livekitMedia'

/**
 * Desenha a transmissão de tela de `userId` (a faixa chega depois do "Assistir"), no espaço de quem o contém. Fica com o SDK, fora da
 * cobertura do Jest como o livekitMedia.ts (ADR 0023/0027); quem usa recebe este componente por injeção.
 */
export function LiveScreen({ userId }: { userId: string }) {
  const [track, setTrack] = useState<VideoTrack | undefined>(() => getScreenTrack(userId))
  useEffect(() => {
    setTrack(getScreenTrack(userId))
    return onScreenTrack((id) => id === userId && setTrack(getScreenTrack(userId)))
  }, [userId])
  return (
    <View style={[StyleSheet.absoluteFill, styles.video]}>
      <VideoView videoTrack={track} objectFit="contain" style={StyleSheet.absoluteFill} />
      {/* Ainda abrindo, ou quem transmite está trocando a janela (docs/adr/0150). */}
      {track ? null : <ActivityIndicator accessibilityLabel="Carregando" color={colors.white} style={StyleSheet.absoluteFill} />}
    </View>
  )
}

const styles = StyleSheet.create({
  video: { backgroundColor: '#000' }
})
