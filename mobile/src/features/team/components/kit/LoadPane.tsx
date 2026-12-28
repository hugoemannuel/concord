import type { ReactNode } from 'react'
import { ActivityIndicator, StyleSheet, Text } from 'react-native'
import { ApiError } from '../../../../shared/api/client'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'
import { LoadFailed } from '../../../../shared/ui/LoadFailed'
import type { LoadState } from '../../lib/loadView'

export function Loading() {
  return <ActivityIndicator accessibilityLabel="Carregando" color={colors.textMuted} style={styles.loading} />
}

/** Um recado sozinho na tela ("Nenhuma conta encontrada."). */
export function Notice({ children }: { children: ReactNode }) {
  return <Text style={styles.notice}>{children}</Text>
}

interface LoadPaneProps<T> {
  state: LoadState<T>
  onRetry: () => void
  failedText?: string
  /** O que dizer do que não existe mais (404): não adianta tentar de novo. */
  notFound?: string
  children: (data: T) => ReactNode
}

/** Carregando, falhou (com "Tentar de novo"), não existe ou o conteúdo. */
export function LoadPane<T>({ state, onRetry, failedText = 'Não foi possível carregar.', notFound, children }: LoadPaneProps<T>) {
  if (state.status === 'loading') return <Loading />
  if (state.status === 'ready') return <>{children(state.data)}</>
  if (notFound && state.error instanceof ApiError && state.error.status === 404) return <Notice>{notFound}</Notice>
  return <LoadFailed text={failedText} onRetry={onRetry} />
}

const styles = StyleSheet.create({
  loading: { paddingVertical: spacing.xl },
  notice: { color: colors.textMuted, fontSize: fontSize.sm }
})
