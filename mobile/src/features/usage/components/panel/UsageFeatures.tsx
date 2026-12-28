import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'
import { Card, Section, Tag } from '../../../team/components/kit/Blocks'
import { ShareBar } from '../../../team/components/kit/FactCard'
import type { UsageFeatureRow, UsageReportData } from '../../api/usageReport'
import { groupFeatures, type FeatureGroup } from '../../lib/featureGroups'
import { COPY, FEATURE_LABELS, STATUS_COPY } from '../../lib/usageCopy'
import { featureFacts, shareLabel } from '../../lib/usageFormat'

function FeatureItem({ row, floor }: { row: UsageFeatureRow; floor: number }) {
  const facts = featureFacts(row, floor).join(' · ')
  // Nos grupos "novas" e "contando" também há função que só alguns veem.
  const restricted = row.limited && row.status !== 'restrita'
  return (
    <View style={styles.item}>
      <View style={styles.head}>
        <Text style={styles.name}>{FEATURE_LABELS[row.key] ?? row.key}</Text>
        <Text style={styles.share}>{shareLabel(row)}</Text>
      </View>
      {row.share === null ? null : <ShareBar share={row.share} />}
      {facts ? <Text style={styles.facts}>{facts}</Text> : null}
      {restricted ? <Tag label={COPY.restrictedTag} /> : null}
    </View>
  )
}

function Group({ group, floor }: { group: FeatureGroup; floor: number }) {
  const { title, hint } = STATUS_COPY[group.status]
  return (
    <Section title={`${title} (${group.rows.length})`} hint={hint}>
      <Card>
        {group.rows.map((row) => (
          <FeatureItem key={row.key} row={row} floor={floor} />
        ))}
      </Card>
    </Section>
  )
}

/** As funções, das mais usadas às que ninguém usa; no fim, as que ainda não dá para julgar. */
export function UsageFeatures({ report }: { report: UsageReportData }) {
  return (
    <>
      {groupFeatures(report.features).map((group) => (
        <Group key={group.status} group={group} floor={report.floor} />
      ))}
    </>
  )
}

const styles = StyleSheet.create({
  item: { gap: spacing.xs, paddingVertical: spacing.xs },
  head: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  name: { flex: 1, color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  share: { color: colors.textNormal, fontSize: fontSize.sm, fontVariant: ['tabular-nums'] },
  facts: { color: colors.textMuted, fontSize: fontSize.xs }
})
