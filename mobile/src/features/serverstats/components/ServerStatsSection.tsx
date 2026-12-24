import { useState } from 'react'
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { LoadFailed } from '../../../shared/ui/LoadFailed'
import { OptionList } from '../../servers/components/editor/OptionList'
import { useServerStats } from '../hooks/useServerStats'
import { DEFAULT_PERIOD, STATS_PERIODS } from '../lib/statsFormat'
import { StatsReport } from './StatsReport'

const PERIODS = STATS_PERIODS.map((days) => ({ value: days as number, label: `${days} dias` }))

/**
 * Configurações do servidor > Estatísticas: se o servidor cresce, se as pessoas
 * conversam e o que usam (docs/adr/0120). Só totais, com Gerenciar servidor.
 */
export function ServerStatsSection({ serverId }: { serverId: string }) {
  const [days, setDays] = useState<number>(DEFAULT_PERIOD)
  const { state, reload } = useServerStats(serverId, days)
  return (
    <View style={styles.section}>
      <Text style={styles.intro}>Só totais do servidor: ninguém aparece pelo nome.</Text>
      <OptionList chips label="Período" options={PERIODS} value={days} onChange={setDays} />
      {state.status === 'loading' ? <ActivityIndicator accessibilityLabel="Carregando as estatísticas" color={colors.textMuted} /> : null}
      {state.status === 'error' ? <LoadFailed text="Não foi possível carregar as estatísticas." onRetry={reload} /> : null}
      {state.status === 'ready' ? <StatsReport stats={state.stats} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  section: { gap: spacing.xl },
  intro: { color: colors.textMuted, fontSize: fontSize.sm }
})
