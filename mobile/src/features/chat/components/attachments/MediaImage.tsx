import { useState } from 'react'
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'

interface MediaImageProps {
  /** null: o endereço ainda não chegou (carregando). */
  src: string | null
  failed: boolean
  failedText: string
  /** Nome da imagem quando quem a envolve não tem um. */
  label?: string
  testID?: string
  resizeMode?: 'cover' | 'contain'
  onError: () => void
  onRetry: () => void
}

/**
 * Uma imagem do chat dentro de uma caixa que já tem o tamanho final: carregando, a imagem ou o aviso com
 * "Tentar de novo". Quem envolve dá o tamanho, então nenhum dos três muda a altura da mensagem.
 */
export function MediaImage({ src, failed, failedText, label, testID, resizeMode = 'cover', onError, onRetry }: MediaImageProps) {
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null)
  if (failed) {
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={`${failedText} Tentar de novo`} onPress={onRetry} style={styles.failed}>
        <Text style={styles.failedText}>{failedText}</Text>
        <Text style={styles.retry}>Tentar de novo</Text>
      </Pressable>
    )
  }
  return (
    <>
      {src ? <Image testID={testID} accessibilityLabel={label} source={{ uri: src }} style={styles.fill} resizeMode={resizeMode} onLoad={() => setLoadedSrc(src)} onError={onError} /> : null}
      {src === null || loadedSrc !== src ? (
        <View style={styles.loading} pointerEvents="none">
          <ActivityIndicator size="small" color={colors.textMuted} />
        </View>
      ) : null}
    </>
  )
}

const styles = StyleSheet.create({
  fill: { width: '100%', height: '100%' },
  loading: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  failed: { flex: 1, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, padding: spacing.sm },
  failedText: { color: colors.textMuted, fontSize: fontSize.xs, textAlign: 'center' },
  retry: { color: colors.textLink, fontSize: fontSize.xs, fontWeight: '600' }
})
