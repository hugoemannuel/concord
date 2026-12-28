import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { LoadFailed } from '../../../shared/ui/LoadFailed'

interface ForumEmptyProps {
  status: string
  /** Há busca ou etiqueta escolhida. */
  filtered: boolean
  canPost: boolean
  onRetry: () => void
}

/** Sem posts na tela: carregando, erro ou vazio (com e sem filtro). */
export function ForumEmpty({ status, filtered, canPost, onRetry }: ForumEmptyProps) {
  if (status === 'loading') return <ActivityIndicator accessibilityLabel="Carregando posts" color={colors.textMuted} />
  if (status === 'error') return <LoadFailed text="Não foi possível carregar os posts." onRetry={onRetry} />
  const invite = canPost ? 'Crie o primeiro e puxe o assunto.' : 'Quando alguém publicar, aparece aqui.'
  return (
    <View style={styles.empty}>
      <Text style={styles.title}>{filtered ? 'Nenhum post encontrado.' : 'Nenhum post ainda.'}</Text>
      <Text style={styles.text}>{filtered ? 'Tente outro título ou tire a etiqueta do filtro.' : invite}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  empty: { alignItems: 'center', gap: spacing.sm, padding: spacing.xl },
  title: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '700' },
  text: { color: colors.textMuted, fontSize: fontSize.sm, textAlign: 'center' }
})
