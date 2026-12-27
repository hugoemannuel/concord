import { useState } from 'react'
import type { RenderDetail } from '../api/apm'
import { formatDuration, formatTooltipTime } from '../lib/apmFormat'
import type { IndexSelection } from '../lib/histogramRange'
import { DistributionChart } from './DistributionChart'
import Button from '../../../shared/ui/Button'
import { ArrowLeftIcon } from '../../../shared/ui/icons'

/** Visão detalhada das renderizações React de uma tela. */
export function RenderDetailView({
  detail,
  onBack
}: {
  detail: RenderDetail
  onBack: () => void
}): React.JSX.Element {
  const maxIdx = Math.max(0, detail.distribution.length - 1)
  const [selection, setSelection] = useState<IndexSelection>({ start: 0, end: maxIdx })

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" icon={ArrowLeftIcon} onClick={onBack}>
            Voltar
          </Button>
          <h2 className="text-ds-md font-semibold text-strong">{detail.screen}</h2>
        </div>
        <span className="text-ds-xs text-muted tabular-nums">
          p50 {formatDuration(detail.p50_ms)} · p95 {formatDuration(detail.p95_ms)} · memo{' '}
          {detail.memo_saved_pct}%
        </span>
      </div>

      <DistributionChart
        title="Distribuição de tempo de render"
        bars={detail.distribution}
        selection={selection}
        onChange={setSelection}
      />

      <section className="flex flex-col gap-3 rounded-lg border border-subtle bg-surface p-4">
        <h3 className="text-ds-md font-semibold text-strong">Amostras mais lentas</h3>
        {detail.samples.length === 0 ? (
          <p className="py-6 text-center text-ds-sm text-muted">
            Nenhuma amostra capturada nesta janela.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] border-collapse text-left text-ds-sm">
              <thead>
                <tr className="border-b border-subtle text-ds-xs font-medium text-muted">
                  <th className="py-2 pr-3">Quando</th>
                  <th className="px-2 py-2">Fase</th>
                  <th className="px-2 py-2">Rota</th>
                  <th className="px-2 py-2 text-right">Real</th>
                  <th className="px-2 py-2 text-right">Sem memo</th>
                  <th className="py-2 pl-2 text-right">Cliente</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-subtle">
                {detail.samples.map((s) => (
                  <tr key={s.id}>
                    <td className="py-2 pr-3 text-ds-xs text-muted tabular-nums">
                      {formatTooltipTime(s.captured_at)}
                    </td>
                    <td className="px-2 py-2 text-ds-xs text-secondary">{s.phase}</td>
                    <td className="px-2 py-2 font-mono text-ds-xs text-strong">
                      {s.route_pattern || '/'}
                    </td>
                    <td className="px-2 py-2 text-right font-medium text-strong tabular-nums">
                      {formatDuration(s.actual_ms)}
                    </td>
                    <td className="px-2 py-2 text-right text-secondary tabular-nums">
                      {formatDuration(s.base_ms)}
                    </td>
                    <td className="py-2 pl-2 text-right text-ds-xs text-muted">
                      {s.target} {s.app_version}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
