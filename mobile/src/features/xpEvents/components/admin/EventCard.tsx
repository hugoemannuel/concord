import { Ionicons } from '@expo/vector-icons'
import type { ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'
import { dateTimeLabel } from '../../../admin/lib/format'
import { Card, Tag, type Tone } from '../../../team/components/kit/Blocks'
import { multiplierLabel, xpEventName } from '../../lib/xpEvents'
import { eventOriginLabel, formatDuration, historyStatusLabel, type AdminXpEvent } from '../../lib/xpEventsAdmin'
import { XP_EVENT_ICONS } from '../xpEventIcons'

function originTone(event: AdminXpEvent): Tone {
  if (event.kind === 'feriado') return 'warning'
  return event.manual ? 'good' : 'neutral'
}

const isPast = (event: AdminXpEvent): boolean => event.status === 'ended' || event.status === 'cancelled'

/** Um evento de XP: o que é, de onde veio, quanto vale e quando; `children` são os botões. */
export function EventCard({ event, children }: { event: AdminXpEvent; children?: ReactNode }) {
  return (
    <Card>
      <View style={styles.row}>
        <Ionicons name={XP_EVENT_ICONS[event.kind]} size={18} color={colors.textBrand} />
        <Text style={styles.name}>{xpEventName(event)}</Text>
        <Text style={styles.percent}>{multiplierLabel(event.percent)} XP</Text>
      </View>
      <View style={styles.row}>
        <Tag label={eventOriginLabel(event)} tone={originTone(event)} />
        {isPast(event) ? <Tag label={historyStatusLabel(event)} tone={event.status === 'cancelled' ? 'danger' : 'neutral'} /> : null}
      </View>
      <Text style={styles.when}>
        {dateTimeLabel(event.starts_at)} até {dateTimeLabel(event.ends_at)} ({formatDuration(event.starts_at, event.ends_at)})
      </Text>
      {children ? <View style={styles.row}>{children}</View> : null}
    </Card>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  name: { flex: 1, color: colors.textStrong, fontSize: fontSize.md, fontWeight: '600' },
  percent: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '700' },
  when: { color: colors.textMuted, fontSize: fontSize.sm }
})
