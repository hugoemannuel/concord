import { useUsageReport, type UsageReportState } from '../hooks/useUsageReport'
import { COPY } from '../lib/usageCopy'
import { UsageFeatures } from './UsageFeatures'
import { UsageReturns } from './UsageReturns'
import { UsageSlices } from './UsageSlices'
import { UsageTiles } from './UsageTiles'
import { Panel } from '../../observability/components/Panel'
import { dayLabel } from '../../serverstats/lib/statsFormat'
import Button from '../../../shared/ui/Button'
import { Skeleton, SkeletonRegion } from '../../../shared/ui/skeleton/Skeleton'

function UsageSkeleton(): React.JSX.Element {
  return (
    <SkeletonRegion label={COPY.loading} className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {['dia', 'semana', 'mes', 'contas'].map((k) => (
          <Skeleton key={k} className="h-20 rounded-lg" />
        ))}
      </div>
      <Skeleton className="h-48 rounded-lg" />
      <Skeleton className="h-64 rounded-lg" />
    </SkeletonRegion>
  )
}

export function UsageTabBody({ state, onRetry }: { state: UsageReportState; onRetry: () => void }): React.JSX.Element {
  if (state.status === 'loading') return <UsageSkeleton />
  if (state.status === 'forbidden') return <p className="text-ds-sm text-muted">{COPY.forbidden}</p>
  if (state.status === 'error') {
    return (
      <div className="flex flex-col items-start gap-3" role="alert">
        <p className="text-ds-sm text-danger">{COPY.error}</p>
        <Button variant="ghost" onClick={onRetry}>
          {COPY.retry}
        </Button>
      </div>
    )
  }
  const { report } = state
  return (
    <>
      <p className="text-ds-sm text-secondary">{COPY.intro(dayLabel(report.through))}</p>
      <UsageTiles report={report} />
      <UsageFeatures report={report} />
      <UsageReturns cohorts={report.cohorts} />
      <UsageSlices report={report} />
      <Panel title={COPY.howTitle}>
        <ul className="flex list-disc flex-col gap-1.5 pl-5 text-ds-sm text-muted">
          {COPY.how.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </Panel>
    </>
  )
}

/**
 * Aba "Uso" do painel (só devs): quantas pessoas usam a Salinha, quantas voltam
 * e quais funções ninguém usa. Só totais. Ver docs/adr/0137-uso-do-app.md.
 */
export default function UsageTab({ days }: { days: number }): React.JSX.Element {
  const { state, reload } = useUsageReport(days)
  return (
    <div className="flex min-w-0 flex-col gap-8">
      <UsageTabBody state={state} onRetry={reload} />
    </div>
  )
}
