import type { ReactNode } from 'react'
import { StyleSheet, Text } from 'react-native'
import { colors, fontSize } from '../../../../shared/theme/tokens'
import { ScrollPane } from '../../../team/components/kit/ScrollPane'
import type { ApmWindow } from '../../api/apmTypes'
import { useApmData } from '../../hooks/useApmData'
import { useAutoRefresh } from '../../hooks/useAutoRefresh'
import { APM_RANGES } from '../../lib/apmFormat'
import { itemQuery, type ApmItemView } from '../../lib/apmUrl'
import { refreshEvery } from '../../lib/collection'
import type { ApmDetailProps } from '../../lib/viewProps'
import { DataBlock } from './DataBlock'

interface DetailPaneProps<T> extends ApmDetailProps {
  view: ApmItemView
  /** Estável (função do módulo). */
  load: (query: string) => Promise<T>
  what: string
  /** O nome do que está aberto; antes de chegar, `data` é null. */
  titleOf: (data: T | null) => string
  mono?: boolean
  children: (data: T) => ReactNode
}

/** A tela de um item aberto: o nome, o período e o conteúdo, que se atualiza sozinho. */
export function DetailPane<T extends ApmWindow>({ view, item, range, load, what, titleOf, mono = false, children }: DetailPaneProps<T>) {
  const { version, refresh } = useAutoRefresh(refreshEvery(range))
  const state = useApmData(load, itemQuery(view, range, item), version)
  return (
    <ScrollPane busy={state.busy} onReload={refresh}>
      <Text accessibilityRole="header" selectable style={[styles.title, mono && styles.mono]}>
        {titleOf(state.data)}
      </Text>
      <Text style={styles.period}>{APM_RANGES.find((r) => r.key === range)?.title}</Text>
      <DataBlock state={state} what={what} onRetry={refresh}>
        {children}
      </DataBlock>
    </ScrollPane>
  )
}

const styles = StyleSheet.create({
  title: { color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700' },
  mono: { fontFamily: 'monospace', fontSize: fontSize.md },
  period: { color: colors.textMuted, fontSize: fontSize.sm }
})
