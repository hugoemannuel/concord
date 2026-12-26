import type { UsageChange, UsageReportData } from '../api/usageReport'
import { COPY } from '../lib/usageCopy'
import { countLabel } from '../lib/usageFormat'
import { Panel } from '../../observability/components/Panel'
import { dayLabel } from '../../serverstats/lib/statsFormat'
import { LineChart } from '../../../shared/ui/chart/LineChart'
import { StatTile, TileGrid } from '../../../shared/ui/StatTile'

/** Quantas pessoas usam a Salinha, e quantas contas novas. */
export function UsageTiles({ report }: { report: UsageReportData }): React.JSX.Element {
  const { active, signups, series, floor } = report
  const tile = (label: string, change: UsageChange): React.JSX.Element => (
    <StatTile
      label={label}
      value={countLabel(change.people, floor)}
      hint={change.before === null ? undefined : COPY.before(countLabel(change.before, floor))}
    />
  )
  return (
    <Panel title={COPY.activeTitle}>
      <TileGrid>
        {tile(COPY.activeDay, active.day)}
        {tile(COPY.activeWeek, active.week)}
        {tile(COPY.activeMonth, active.month)}
        {tile(COPY.signups(report.days), signups)}
      </TileGrid>
      {series.length > 1 ? (
        <LineChart
          title={COPY.chartTitle}
          unit=""
          times={series.map((d) => d.day)}
          pointLabel={dayLabel}
          series={[
            { label: COPY.chartWeek, values: series.map((d) => d.week), slot: 1 },
            { label: COPY.chartDay, values: series.map((d) => d.people), slot: 2, dashed: true }
          ]}
          showRange
        />
      ) : (
        <p className="text-ds-sm text-muted">{COPY.chartEmpty}</p>
      )}
    </Panel>
  )
}
