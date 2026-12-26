import type { UsageReportData, UsageSlice } from '../api/usageReport'
import { COPY, PLATFORM_LABELS } from '../lib/usageCopy'
import { countLabel } from '../lib/usageFormat'
import { ShareBar } from './ShareBar'
import { Empty, Panel } from '../../observability/components/Panel'
import { dayLabel } from '../../serverstats/lib/statsFormat'

interface SliceListProps {
  title: string
  slices: UsageSlice[]
  floor: number
  label: (value: string) => string
}

function SliceList({ title, slices, floor, label }: SliceListProps): React.JSX.Element {
  // A barra compara com a maior fatia: a mesma pessoa pode estar em duas (PC e celular).
  const most = Math.max(1, ...slices.map((s) => s.people ?? 0))
  return (
    <Panel title={title}>
      {slices.length === 0 ? (
        <Empty>{COPY.slicesEmpty}</Empty>
      ) : (
        <ul className="flex min-w-0 flex-col gap-3 rounded-lg bg-surface p-3">
          {slices.map((s) => (
            <li key={s.value} className="flex min-w-0 flex-col gap-1.5 text-ds-sm">
              <span className="flex justify-between gap-3">
                <span className="min-w-0 break-words text-strong">{label(s.value)}</span>
                <span className="shrink-0 text-secondary tabular-nums">{countLabel(s.people, floor)}</span>
              </span>
              {s.people !== null && <ShareBar share={(100 * s.people) / most} />}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}

/** Pessoas por plataforma e pela versão que usam agora. */
export function UsageSlices({ report }: { report: UsageReportData }): React.JSX.Element {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="grid min-w-0 gap-6 md:grid-cols-2">
        <SliceList
          title={COPY.platformsTitle}
          slices={report.platforms}
          floor={report.floor}
          label={(v) => PLATFORM_LABELS[v] ?? v}
        />
        <SliceList
          title={COPY.versionsTitle}
          slices={report.versions}
          floor={report.floor}
          label={(v) => (v === 'outras' ? COPY.otherVersions : v)}
        />
      </div>
      <p className="text-ds-xs text-muted">{COPY.slicesSince(dayLabel(report.signals_since))}</p>
    </div>
  )
}
