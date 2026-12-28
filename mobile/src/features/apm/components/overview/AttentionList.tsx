import { router } from 'expo-router'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'
import { Card, Tag } from '../../../team/components/kit/Blocks'
import { Notice } from '../../../team/components/kit/LoadPane'
import { apmItemRoute } from '../../../team/lib/teamArea'
import type { ApmRange, AttentionItem } from '../../api/apmTypes'
import { attentionSubject, attentionText } from '../../lib/attention'

function AttentionCard({ item, range }: { item: AttentionItem; range: ApmRange }) {
  const { title, reason, view, item: id } = attentionText(item)
  const subject = attentionSubject(item)
  const urgent = item.severity === 'alta'
  return (
    <Card label={`${urgent ? 'Urgente. ' : ''}${title}: ${subject}. ${reason}`} onPress={() => router.push(apmItemRoute(view, id, range))}>
      <View style={styles.head}>
        <Text style={[styles.title, { color: urgent ? colors.textDanger : colors.textWarning }]}>{title}</Text>
        {urgent ? <Tag label="Urgente" tone="danger" /> : null}
      </View>
      <Text style={styles.subject}>{subject}</Text>
      <Text style={styles.reason}>{reason}</Text>
    </Card>
  )
}

/** O que arrumar primeiro: o mais urgente em cima, com o motivo; tocar abre o detalhe. */
export function AttentionList({ items, range }: { items: AttentionItem[]; range: ApmRange }) {
  if (items.length === 0) return <Notice>Nada fora do normal neste período.</Notice>
  return items.map((item) => <AttentionCard key={`${item.kind}:${attentionText(item).item}`} item={item} range={range} />)
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  title: { fontSize: fontSize.md, fontWeight: '700' },
  subject: { color: colors.textStrong, fontSize: fontSize.sm, fontFamily: 'monospace' },
  reason: { color: colors.textSecondary, fontSize: fontSize.sm, lineHeight: 20 }
})
