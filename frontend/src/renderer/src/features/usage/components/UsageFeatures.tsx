import type { UsageFeatureRow, UsageReportData } from '../api/usageReport'
import { groupFeatures, type FeatureGroup } from '../lib/featureGroups'
import { COPY, FEATURE_LABELS, STATUS_COPY } from '../lib/usageCopy'
import { featureFacts, shareLabel } from '../lib/usageFormat'
import { ShareBar } from './ShareBar'
import { Panel } from '../../observability/components/Panel'

function FeatureItem({ row, floor }: { row: UsageFeatureRow; floor: number }): React.JSX.Element {
  const facts = featureFacts(row, floor)
  // Nos grupos "novas" e "contando" também há função que só alguns veem.
  const restricted = row.limited && row.status !== 'restrita'
  return (
    <li className="flex min-w-0 flex-col gap-1.5 rounded-lg bg-surface p-3">
      <div className="flex min-w-0 items-baseline justify-between gap-3">
        <span className="min-w-0 text-ds-sm font-medium break-words text-strong">{FEATURE_LABELS[row.key] ?? row.key}</span>
        <span className="shrink-0 text-ds-sm font-semibold text-strong tabular-nums">{shareLabel(row)}</span>
      </div>
      {row.share !== null && <ShareBar share={row.share} />}
      {(facts.length > 0 || restricted) && (
        <p className="flex flex-wrap gap-x-3 gap-y-0.5 text-ds-xs text-muted tabular-nums">
          {facts.map((fact) => (
            <span key={fact}>{fact}</span>
          ))}
          {restricted && <span>{COPY.restrictedTag}</span>}
        </p>
      )}
    </li>
  )
}

function Group({ group, floor }: { group: FeatureGroup; floor: number }): React.JSX.Element {
  const { title, hint } = STATUS_COPY[group.status]
  return (
    <section className="flex min-w-0 flex-col gap-2" aria-label={title}>
      <div>
        <h3 className="text-ds-sm font-semibold text-strong">
          {title} <span className="font-normal text-muted">({group.rows.length})</span>
        </h3>
        <p className="text-ds-xs text-muted">{hint}</p>
      </div>
      <ul className="grid min-w-0 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {group.rows.map((row) => (
          <FeatureItem key={row.key} row={row} floor={floor} />
        ))}
      </ul>
    </section>
  )
}

/** As funções, das mais usadas às que ninguém usa; no fim, as que ainda não dá para julgar. */
export function UsageFeatures({ report }: { report: UsageReportData }): React.JSX.Element {
  return (
    <Panel title={COPY.featuresTitle}>
      <div className="flex min-w-0 flex-col gap-6">
        {groupFeatures(report.features).map((group) => (
          <Group key={group.status} group={group} floor={report.floor} />
        ))}
      </div>
    </Panel>
  )
}
