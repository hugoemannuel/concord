import type { UsageCohort } from '../api/usageReport'
import { COPY } from '../lib/usageCopy'
import { Empty, Panel, ScrollTable } from '../../observability/components/Panel'
import { dayLabel } from '../../serverstats/lib/statsFormat'
import { numberLabel } from '../../../shared/lib/numberLabel'

const percent = (value: number | null): string => (value === null ? '—' : `${value}%`)

/** Por semana de cadastro, que parte voltou no dia seguinte, em uma semana e em um mês. */
export function UsageReturns({ cohorts }: { cohorts: UsageCohort[] }): React.JSX.Element {
  return (
    <Panel title={COPY.returnsTitle}>
      <p className="text-ds-sm text-muted">{COPY.returnsHint}</p>
      {cohorts.length === 0 ? (
        <Empty>{COPY.returnsEmpty}</Empty>
      ) : (
        <ScrollTable head={COPY.returnsHead} label={COPY.returnsTitle}>
          {cohorts.map((c) => (
            <tr key={c.week}>
              <th scope="row" className="px-3 py-2 font-medium tabular-nums">
                {dayLabel(c.week)}
              </th>
              <td>{numberLabel(c.signups, 0)}</td>
              <td>{percent(c.d1)}</td>
              <td>{percent(c.d7)}</td>
              <td>{percent(c.d30)}</td>
            </tr>
          ))}
        </ScrollTable>
      )}
    </Panel>
  )
}
