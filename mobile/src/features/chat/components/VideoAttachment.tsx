import { Ionicons } from '@expo/vector-icons'
import { useEvent } from 'expo'
import { useVideoPlayer, VideoView } from 'expo-video'
import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import type { Attachment } from '../api/messages'
import { useMediaSrc } from '../hooks/useMediaSrc'
import { fitMedia, formatBytes } from '../lib/attachments'

// No celular a caixa nunca passa da largura útil da conversa (a mesma das imagens).
const PHONE_MAX = { width: 280, height: 300 }
// No Android, o VideoView do expo-video reenvia toques ao JS mesmo com controles nativos; reter o responder
// aqui evita que o Pressable da mensagem dispare onLongPress, mas devolve true na liberação para a lista rolar.
const claimTouch = (): boolean => true

/** O vídeo tocando na própria conversa, com os controles do sistema e tela cheia. Erro (token vencido) avisa quem montou. */
function InlineVideo({ src, label, onError }: { src: string; label: string; onError: () => void }) {
  const player = useVideoPlayer(src, (p) => p.play())
  const { status } = useEvent(player, 'statusChange', { status: player.status })
  useEffect(() => {
    if (status === 'error') onError()
  }, [status, onError])
  return <VideoView testID="anexo-video" accessibilityLabel={label} player={player} nativeControls surfaceType="textureView" contentFit="contain" fullscreenOptions={{ enable: true }} style={styles.fill} />
}

/**
 * Vídeo da mensagem: a caixa já no tamanho final, com o botão de tocar. Só busca o arquivo ao tocar (vídeo
 * pesa e a conversa pode ter muitos); aí toca ali mesmo, sem sair do app.
 */
export function VideoAttachment({ attachment }: { attachment: Attachment }) {
  const [playing, setPlaying] = useState(false)
  const { src, onError, failed } = useMediaSrc(attachment.id, playing, attachment.url)
  const box = fitMedia(attachment.width, attachment.height, PHONE_MAX)
  if (playing && src && !failed) {
    return (
      <View testID="anexo-video-caixa" onStartShouldSetResponder={claimTouch} onResponderTerminationRequest={claimTouch} style={[styles.media, box]}>
        <InlineVideo key={src} src={src} label={attachment.filename} onError={onError} />
      </View>
    )
  }
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Reproduzir ${attachment.filename}`} onPress={() => setPlaying(true)} style={[styles.media, box]}>
      {failed ? (
        <Text style={styles.failed}>Não foi possível carregar o vídeo.</Text>
      ) : (
        <>
          <Ionicons name="play-circle" size={56} color={colors.textStrong} />
          <Text style={styles.meta} numberOfLines={1}>
            {attachment.filename} · {formatBytes(attachment.size_bytes)}
          </Text>
        </>
      )}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  media: { maxWidth: '100%', borderRadius: radius.md, overflow: 'hidden', backgroundColor: '#000', alignItems: 'center', justifyContent: 'center', gap: spacing.xs },
  fill: { width: '100%', height: '100%' },
  meta: { color: colors.textMuted, fontSize: fontSize.xs, paddingHorizontal: spacing.sm, maxWidth: '100%' },
  failed: { color: colors.textMuted, fontSize: fontSize.xs, textAlign: 'center', padding: spacing.sm }
})
