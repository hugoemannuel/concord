import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing, veil } from '../../../shared/theme/tokens'
import { embedStyles } from './embedStyles'

/** O lugar do cartão enquanto a prévia não chega: a mesma faixa, linhas e imagem (16:9), para a lista não pular. */
export function EmbedLoading() {
  return (
    <View accessible accessibilityLabel="Carregando" testID="previa-carregando" style={embedStyles.card}>
      <View style={[styles.line, styles.site]} />
      <View style={[styles.line, styles.title]} />
      <View style={[embedStyles.image, styles.media]}>
        <ActivityIndicator size="small" color={colors.textMuted} />
      </View>
    </View>
  )
}

/** Falha passageira (rede, muitas prévias de uma vez): uma linha com "Tentar de novo". */
export function EmbedFailed({ onRetry }: { onRetry: () => void }) {
  return (
    <View style={[embedStyles.card, styles.failed]}>
      <Text style={styles.failedText}>Não foi possível carregar a prévia.</Text>
      <Pressable accessibilityRole="button" onPress={onRetry} style={styles.retry}>
        <Text style={styles.retryText}>Tentar de novo</Text>
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  line: { borderRadius: radius.sm, backgroundColor: veil(0.08) },
  site: { width: '30%', height: 14 },
  title: { width: '80%', height: 20 },
  media: { alignItems: 'center', justifyContent: 'center' },
  failed: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', paddingVertical: 0 },
  failedText: { flexShrink: 1, color: colors.textMuted, fontSize: fontSize.sm },
  retry: { minHeight: MIN_TOUCH, justifyContent: 'center' },
  retryText: { color: colors.textLink, fontSize: fontSize.sm, fontWeight: '600' }
})
