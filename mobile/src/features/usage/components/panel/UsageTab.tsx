import { StyleSheet, Text, View } from 'react-native'
import { numberLabel } from '../../../../shared/lib/numberLabel'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'
import { dayLabel } from '../../../serverstats/lib/statsFormat'
import { Card, Section, TileGrid, type Tile } from '../../../team/components/kit/Blocks'
import { FactCard, ShareBar } from '../../../team/components/kit/FactCard'
import { LoadPane, Notice } from '../../../team/components/kit/LoadPane'
import { ScrollPane } from '../../../team/components/kit/ScrollPane'
import { TimeChart } from '../../../team/components/kit/TimeChart'
import { useLoad } from '../../../team/hooks/useLoad'
import { fetchUsageReport, type UsageChange, type UsageCohort, type UsageReportData, type UsageSlice } from '../../api/usageReport'
import { COPY, PLATFORM_LABELS } from '../../lib/usageCopy'
import { countLabel } from '../../lib/usageFormat'
import { UsageFeatures } from './UsageFeatures'

const load = (days: string): Promise<UsageReportData> => fetchUsageReport(Number(days))
const percent = (value: number | null): string => (value === null ? '—' : `${value}%`)

/** Quantas pessoas usam a Salinha, e quantas contas novas. */
function Active({ report }: { report: UsageReportData }) {
  const { active, signups, series, floor, days } = report
  const tile = (label: string, change: UsageChange): Tile => ({
    label,
    value: countLabel(change.people, floor),
    hint: change.before === null ? undefined : COPY.before(countLabel(change.before, floor))
  })
  return (
    <Section title={COPY.activeTitle}>
      <TileGrid tiles={[tile(COPY.activeDay, active.day), tile(COPY.activeWeek, active.week), tile(COPY.activeMonth, active.month), tile(COPY.signups(days), signups)]} />
      {series.length > 1 ? (
        <TimeChart
          title={COPY.chartTitle}
          unit=""
          times={series.map((d) => d.day)}
          pointLabel={dayLabel}
          series={[
            { label: COPY.chartWeek, values: series.map((d) => d.week), slot: 1 },
            { label: COPY.chartDay, values: series.map((d) => d.people), slot: 2, dashed: true }
          ]}
        />
      ) : (
        <Notice>{COPY.chartEmpty}</Notice>
      )}
    </Section>
  )
}

/** Por semana de cadastro, que parte voltou no dia seguinte, em uma semana e em um mês. */
function Returns({ cohorts }: { cohorts: UsageCohort[] }) {
  const [week, signups, d1, d7, d30] = COPY.returnsHead
  return (
    <Section title={COPY.returnsTitle} hint={COPY.returnsHint}>
      {cohorts.length === 0 ? <Notice>{COPY.returnsEmpty}</Notice> : null}
      {cohorts.map((c) => (
        <FactCard
          key={c.week}
          title={`${week} ${dayLabel(c.week)}`}
          facts={[
            { label: signups, value: numberLabel(c.signups, 0) },
            { label: d1, value: percent(c.d1) },
            { label: d7, value: percent(c.d7) },
            { label: d30, value: percent(c.d30) }
          ]}
        />
      ))}
    </Section>
  )
}

interface SlicesProps {
  title: string
  slices: UsageSlice[]
  floor: number
  label: (value: string) => string
}

function Slices({ title, slices, floor, label }: SlicesProps) {
  // A barra compara com a maior fatia: a mesma pessoa pode estar em duas (PC e celular).
  const most = Math.max(1, ...slices.map((s) => s.people ?? 0))
  return (
    <Section title={title}>
      {slices.length === 0 ? (
        <Notice>{COPY.slicesEmpty}</Notice>
      ) : (
        <Card>
          {slices.map((s) => (
            <View key={s.value} style={styles.slice}>
              <View style={styles.head}>
                <Text style={styles.name}>{label(s.value)}</Text>
                <Text style={styles.count}>{countLabel(s.people, floor)}</Text>
              </View>
              {s.people === null ? null : <ShareBar share={(100 * s.people) / most} />}
            </View>
          ))}
        </Card>
      )}
    </Section>
  )
}

function Report({ report }: { report: UsageReportData }) {
  return (
    <>
      <Notice>{COPY.intro(dayLabel(report.through))}</Notice>
      <Active report={report} />
      <UsageFeatures report={report} />
      <Returns cohorts={report.cohorts} />
      <Slices title={COPY.platformsTitle} slices={report.platforms} floor={report.floor} label={(v) => PLATFORM_LABELS[v] ?? v} />
      <Slices title={COPY.versionsTitle} slices={report.versions} floor={report.floor} label={(v) => (v === 'outras' ? COPY.otherVersions : v)} />
      <Notice>{COPY.slicesSince(dayLabel(report.signals_since))}</Notice>
      <Section title={COPY.howTitle}>
        {COPY.how.map((line) => (
          <Notice key={line}>{line}</Notice>
        ))}
      </Section>
    </>
  )
}

/** Aba Uso: quantas pessoas usam a Salinha, quantas voltam e quais funções ninguém usa. Só totais (docs/adr/0137). */
export function UsageTab({ days }: { days: number }) {
  const { state, busy, reload } = useLoad(load, String(days))
  return (
    <ScrollPane busy={busy} onReload={reload}>
      <LoadPane state={state} onRetry={reload} failedText={COPY.error} forbidden={COPY.forbidden}>
        {(report) => <Report report={report} />}
      </LoadPane>
    </ScrollPane>
  )
}

const styles = StyleSheet.create({
  slice: { gap: spacing.xs },
  head: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  name: { flex: 1, color: colors.textNormal, fontSize: fontSize.sm },
  count: { color: colors.textMuted, fontSize: fontSize.sm, fontVariant: ['tabular-nums'] }
})
