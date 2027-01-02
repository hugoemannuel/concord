import Button from '../../../shared/ui/Button'
import type { AppFilter, LiveReport } from '../api/observability'
import { sizeLabel, TARGET_OPTIONS, versionChoices } from '../lib/reportFilter'

/** De qual app são os números e quantas sessões entraram na conta. */
export function ReportFilters({
  report,
  filter,
  onChange
}: {
  /** null = ainda carregando. */
  report: LiveReport | null
  filter: AppFilter
  onChange: (filter: AppFilter) => void
}): React.JSX.Element {
  const size = sizeLabel(report)
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div role="group" aria-label="App" className="flex flex-wrap gap-1">
          {TARGET_OPTIONS.map((o) => (
            <Button
              key={o.value}
              variant={o.value === filter.target ? 'primary' : 'secondary'}
              aria-pressed={o.value === filter.target}
              onClick={() => onChange({ target: o.value, version: '' })}
            >
              {o.label}
            </Button>
          ))}
        </div>
        {filter.target !== '' && (
          <label className="flex min-w-0 flex-col gap-1.5 text-ds-sm font-medium text-secondary md:w-60">
            Versão
            <select
              name="report-version"
              className="glass-input min-h-10"
              value={filter.version}
              onChange={(e) => onChange({ ...filter, version: e.target.value })}
            >
              <option value="" className="bg-floating">
                Todas as versões
              </option>
              {versionChoices(report?.apps ?? [], filter.target, filter.version).map((v) => (
                <option key={v.value} value={v.value} className="bg-floating">
                  {v.label}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {size && <p className="text-ds-sm text-muted">{size} no período.</p>}
      {report?.truncated && (
        <p className="text-ds-sm text-warning">
          O período tem sessões demais: só as mais novas entraram na conta. Escolha um período
          menor.
        </p>
      )}
    </div>
  )
}
