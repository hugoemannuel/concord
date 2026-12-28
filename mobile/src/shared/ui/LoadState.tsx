import { Ionicons } from '@expo/vector-icons'
import type { ReactNode } from 'react'
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../theme/tokens'
import { Button } from './Button'

interface EmptyInfo {
  /** O que dizer: "Nenhum convite ainda." */
  text: string
  icon?: keyof typeof Ionicons.glyphMap
  /** O que a pessoa pode fazer a respeito. */
  action?: { label: string; onPress: () => void }
}

interface LoadStateProps {
  status: 'loading' | 'error' | 'ready'
  /** Para o leitor de tela: "Carregando convites". */
  loadingLabel: string
  /** O que não carregou: "Não foi possível carregar os convites." */
  errorText: string
  onRetry: () => void
  /** Carregou e não há nada para mostrar; sem ele, saem os `children`. */
  empty?: EmptyInfo | null
  children?: ReactNode
}

function Empty({ text, icon, action }: EmptyInfo) {
  return (
    <View style={styles.box}>
      {icon ? <Ionicons name={icon} size={40} color={colors.textFaint} /> : null}
      <Text style={styles.text}>{text}</Text>
      {action ? <Button title={action.label} variant="secondary" onPress={action.onPress} /> : null}
    </View>
  )
}

/**
 * Os três estados de uma tela ou lista que busca algo: carregando, erro com "Tentar de novo" e vazio. Numa lista, vai no
 * `ListEmptyComponent`. Para puxar e atualizar, junte o `usePullToRefresh`.
 */
export function LoadState({ status, loadingLabel, errorText, onRetry, empty, children }: LoadStateProps) {
  if (status === 'loading') {
    return (
      <View style={styles.box}>
        <ActivityIndicator accessibilityLabel={loadingLabel} color={colors.brand} />
      </View>
    )
  }
  if (status === 'error') {
    return (
      <View accessibilityLiveRegion="polite" style={styles.box}>
        <Text style={styles.text}>{errorText}</Text>
        <Button title="Tentar de novo" variant="secondary" onPress={onRetry} />
      </View>
    )
  }
  return empty ? <Empty {...empty} /> : children
}

const styles = StyleSheet.create({
  box: { flexGrow: 1, width: '100%', maxWidth: 480, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', gap: spacing.md, padding: spacing.xl },
  text: { color: colors.textMuted, fontSize: fontSize.md, textAlign: 'center' }
})
