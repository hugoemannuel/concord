import { useEffect } from 'react'
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { formatXP, weekBreakdown, type WeekRow } from '../lib/serverLevel'
import { useServerLevelStore } from '../store/serverLevelStore'
import { ServerLevelBar } from './ServerLevelBar'

function SourceRow({ row }: { row: WeekRow }) {
  return (
    <View accessible accessibilityLabel={`${row.label}: ${formatXP(row.xp)} XP`} style={styles.source}>
      <View style={styles.between}>
        <Text numberOfLines={1} style={styles.label}>
          {row.label}
        </Text>
        <Text style={styles.muted}>{formatXP(row.xp)} XP</Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${row.percent}%` }]} />
      </View>
    </View>
  )
}

/** Nível, barra e de onde veio o XP nos últimos 7 dias, por fonte. */
export function ServerLevelDetails({ serverId }: { serverId: string }) {
  const progress = useServerLevelStore((s) => s.byServer[serverId])
  const week = useServerLevelStore((s) => s.week[serverId])
  const load = useServerLevelStore((s) => s.load)
  // Sempre recarrega: a semana não vem pelo WebSocket.
  useEffect(() => {
    void load(serverId)
  }, [serverId, load])
  if (!progress) return <ActivityIndicator accessibilityLabel="Carregando nível…" color={colors.textMuted} />
  const { rows, total } = weekBreakdown(week ?? [])
  return (
    <View style={styles.page}>
      <View style={styles.card}>
        <ServerLevelBar progress={progress} />
        <Text style={styles.small}>{formatXP(progress.xp)} XP no total</Text>
      </View>
      <View style={styles.week}>
        <View style={styles.between}>
          <Text accessibilityRole="header" style={styles.title}>
            Últimos 7 dias
          </Text>
          <Text style={styles.small}>{formatXP(total)} XP</Text>
        </View>
        {rows.map((row) => (
          <SourceRow key={row.source} row={row} />
        ))}
      </View>
      <Text style={styles.small}>
        O nível sobe só com quem usa o servidor: membros novos, mensagens, figurinhas, sons, tempo em call e lives. Contas sem e-mail confirmado e bots não contam, e cada pessoa tem um limite por dia em cada fonte.
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  page: { gap: spacing.lg },
  card: { gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgSurface },
  week: { gap: spacing.md },
  between: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: spacing.sm },
  title: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  source: { gap: spacing.xs },
  label: { flexShrink: 1, color: colors.textNormal, fontSize: fontSize.sm },
  muted: { color: colors.textMuted, fontSize: fontSize.sm },
  small: { color: colors.textMuted, fontSize: fontSize.xs },
  track: { height: 4, borderRadius: 2, overflow: 'hidden', backgroundColor: colors.bgAccent },
  fill: { height: '100%', borderRadius: 2, backgroundColor: colors.brand }
})
