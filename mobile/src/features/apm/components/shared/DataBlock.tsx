import type { ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'
import { LoadFailed } from '../../../../shared/ui/LoadFailed'
import { Loading } from '../../../team/components/kit/LoadPane'
import type { ApmData } from '../../lib/apmData'
import { formatClock } from '../../lib/apmFormat'
import type { ApmView } from '../../lib/apmUrl'
import { COLLECTION_HOW } from '../../lib/collection'

interface DataBlockProps<T> {
  state: ApmData<T>
  /** O que está carregando, para o aviso de erro ("as rotas"). */
  what: string
  onRetry: () => void
  children: (data: T) => ReactNode
}

/**
 * Carregando, erro ou o conteúdo. Com dado na tela ele nunca some: fica mais
 * claro enquanto o novo período chega, e a falha ao atualizar vira uma linha.
 */
export function DataBlock<T>({ state, what, onRetry, children }: DataBlockProps<T>) {
  if (state.data === null) return state.failed ? <LoadFailed text={`Não deu para carregar ${what}.`} onRetry={onRetry} /> : <Loading />
  return (
    <>
      <RefreshFailed state={state} what={what} onRetry={onRetry} />
      <View style={[styles.body, state.stale && styles.stale]}>{children(state.data)}</View>
    </>
  )
}

/** A atualização falhou, mas o que já estava na tela continua lá. */
export function RefreshFailed<T>({ state, what, onRetry }: Omit<DataBlockProps<T>, 'children'>) {
  if (!state.failed || state.data === null) return null
  return <LoadFailed text={`Não deu para atualizar ${what}. Mostrando o que chegou às ${formatClock(new Date(state.at).toISOString())}.`} onRetry={onRetry} />
}

/** Período sem dado: diz que não há e como o dado entra. */
export function EmptyPeriod({ view }: { view: ApmView }) {
  const { empty, how } = COLLECTION_HOW[view]
  return (
    <View style={styles.empty}>
      <Text style={styles.emptyTitle}>{empty}</Text>
      <Text style={styles.how}>{how} Tudo fica guardado por 14 dias.</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  body: { gap: spacing.lg },
  stale: { opacity: 0.6 },
  empty: { gap: spacing.xs, paddingVertical: spacing.lg },
  emptyTitle: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '600' },
  how: { color: colors.textMuted, fontSize: fontSize.sm }
})
