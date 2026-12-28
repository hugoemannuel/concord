import type { BreakdownPct } from '../../api/apmTypes'
import '../../../../shared/ui/chart/chart.css'

const LAYERS: { key: keyof BreakdownPct; label: string; color: string }[] = [
  { key: 'app', label: 'Código', color: 'var(--viz-1)' },
  { key: 'db', label: 'Banco', color: 'var(--viz-2)' },
  { key: 'other', label: 'Serviços de fora', color: 'var(--text-muted)' }
]

/** Para onde vai o tempo de um pedido, em 100%. */
export function LayerBar({ breakdown }: { breakdown: BreakdownPct }): React.JSX.Element {
  return (
    <div className="data-chart flex min-w-0 flex-col gap-2 rounded-lg bg-surface p-3">
      <div aria-hidden="true" className="flex h-3 w-full gap-0.5 overflow-hidden rounded">
        {LAYERS.filter((l) => breakdown[l.key] > 0).map((l) => (
          <span key={l.key} style={{ width: `${breakdown[l.key]}%`, background: l.color }} />
        ))}
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-ds-sm text-secondary">
        {LAYERS.map((l) => (
          <li key={l.key} className="flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="size-2 rounded-full"
              style={{ background: l.color }}
            />
            {l.label}{' '}
            <span className="font-medium text-strong tabular-nums">{breakdown[l.key]}%</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
