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

/** O recado de uma recusa do servidor; null quando vale tentar de novo. */
function refusal(error: unknown, texts: Record<number, string | undefined>): string | null {
  return error instanceof ApiError ? (texts[error.status] ?? null) : null
}

interface LoadPaneProps<T> {
  state: LoadState<T>
  onRetry: () => void
  failedText?: string
  /** O que dizer do que não existe mais (404): não adianta tentar de novo. */
  notFound?: string
  /** O que dizer a quem não pode ver (403): também não adianta tentar de novo. */
  forbidden?: string
  children: (data: T) => ReactNode
}

/** Carregando, falhou (com "Tentar de novo"), não existe ou o conteúdo. */
export function LoadPane<T>({ state, onRetry, failedText = 'Não foi possível carregar.', notFound, forbidden, children }: LoadPaneProps<T>) {
  if (state.status === 'loading') return <Loading />
  if (state.status === 'ready') return <>{children(state.data)}</>
  const reason = refusal(state.error, { 404: notFound, 403: forbidden })
  if (reason) return <Notice>{reason}</Notice>
  return <LoadFailed text={failedText} onRetry={onRetry} />
}

const styles = StyleSheet.create({
  loading: { paddingVertical: spacing.xl },
  notice: { color: colors.textMuted, fontSize: fontSize.sm }
})
