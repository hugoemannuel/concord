import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { countLabel, formatDeadlineLong, sortOptions } from '../lib/nameVote'
import { useNameVoteStore } from '../store/nameVoteStore'
import { StatusPill } from './StatusPill'

const TOP = 3

/** O cartão da votação, no topo das Novidades e no convite do Salinha Bot na DM. Some quando não há votação ligada. */
export function NameVoteCard({ action = 'Ver votação e sugerir' }: { action?: string }) {
  const { view, show } = useNameVoteStore()
  if (!view) return null
  const top = sortOptions(view.options, view.total, 'top').slice(0, TOP)
  return (
    <View style={styles.card}>
      <Text accessibilityRole="header" style={styles.title}>
        Votação do novo nome da Salinha
      </Text>
      <StatusPill closed={view.closed} text={view.closed ? 'encerrada' : `aberta até ${formatDeadlineLong(view.ends_at)}`} />
      <Text style={styles.muted}>{countLabel(view)}</Text>
      {top.map((o) => (
        <View key={o.id} style={styles.option}>
          <Text style={styles.muted}>{`${o.rank}º · ${o.pct}%`}</Text>
          <Text style={styles.name}>{o.name}</Text>
        </View>
      ))}
      <Button title={action} variant="secondary" onPress={show} />
    </View>
  )
}

const styles = StyleSheet.create({
  card: { maxWidth: 480, gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderNormal, backgroundColor: colors.bgSurface },
  title: { color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700' },
  muted: { color: colors.textMuted, fontSize: fontSize.sm },
  option: { gap: 2, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.md, backgroundColor: colors.bgAccent },
  name: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '600' }
})
