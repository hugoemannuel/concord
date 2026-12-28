import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import type { ChangelogRelease } from '../api/changelog'
import { formatReleaseDate, groupEntries } from '../lib/changelog'
import { BulletList } from './BulletList'

function Group({ title, items, tone }: { title: string; items: string[]; tone: string }) {
  if (items.length === 0) return null
  return (
    <View style={styles.group}>
      <Text style={[styles.tag, { color: tone }]}>{title}</Text>
      <BulletList items={items} />
    </View>
  )
}

interface ReleaseCardProps {
  release: ChangelogRelease
  /** É a versão deste app. */
  current: boolean
  /** A altura em que o cartão ficou na lista (para rolar até ele). */
  onLayout?: (y: number) => void
}

/** Uma versão e o que ela trouxe; a deste app leva "Você está aqui". */
export function ReleaseCard({ release, current, onLayout }: ReleaseCardProps) {
  const { features, fixes } = groupEntries(release)
  return (
    <View style={[styles.card, current && styles.current]} onLayout={onLayout ? ({ nativeEvent }) => onLayout(nativeEvent.layout.y) : undefined}>
      <View style={styles.versionRow}>
        <Text style={styles.version}>v{release.version}</Text>
        <Text style={styles.date}>{formatReleaseDate(release.released_at)}</Text>
        {current ? <Text style={styles.here}>Você está aqui</Text> : null}
      </View>
      {release.summary ? <Text style={styles.summary}>{release.summary}</Text> : null}
      <Group title="Novidades" items={features} tone={colors.green} />
      <Group title="Correções" items={fixes} tone={colors.yellow} />
      {features.length + fixes.length === 0 ? <Text style={styles.summary}>Sem notas para esta versão.</Text> : null}
    </View>
  )
}

/** Versões seguidas sem nada a contar: "v0.6.4 a v0.6.2" ou só "v0.6.4". */
export function QuietRow({ versions }: { versions: string[] }) {
  const label = versions.length === 1 ? `v${versions[0]}` : `v${versions[0]} a v${versions[versions.length - 1]}`
  return <Text style={styles.quiet}>{label} · sem mudanças visíveis</Text>
}

const styles = StyleSheet.create({
  card: { gap: spacing.xs, padding: spacing.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgSurface },
  current: { borderColor: colors.brand },
  versionRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  version: { color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700' },
  date: { color: colors.textMuted, fontSize: fontSize.sm },
  here: { overflow: 'hidden', paddingHorizontal: spacing.sm, paddingVertical: 2, borderRadius: radius.pill, backgroundColor: colors.brand, color: colors.white, fontSize: fontSize.xs, fontWeight: '600' },
  summary: { color: colors.textMuted, fontSize: fontSize.sm },
  group: { gap: spacing.xs, marginTop: spacing.sm },
  tag: { fontSize: fontSize.sm, fontWeight: '700' },
  quiet: { color: colors.textFaint, fontSize: fontSize.xs, paddingHorizontal: spacing.xs }
})
