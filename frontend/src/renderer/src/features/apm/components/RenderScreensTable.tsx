import { useMemo, useState } from 'react'
import type { RenderScreenRow } from '../api/apm'
import { formatDuration } from '../lib/apmFormat'
import Input from '../../../shared/ui/Input'
import { LayersIcon, SearchIcon } from '../../../shared/ui/icons'

/** Tabela de telas monitoradas via React.Profiler no mesmo padrão dos Endpoints. */
export function RenderScreensTable({
  rows,
  onSelect
}: {
  rows: RenderScreenRow[]
  onSelect: (screen: string) => void
}): React.JSX.Element {
  const [query, setQuery] = useState('')
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return q
      ? rows.filter(
          (r) => r.screen.toLowerCase().includes(q) || r.phase.toLowerCase().includes(q)
        )
      : rows
  }, [rows, query])

  return (
    <section className="flex flex-col gap-3 rounded-lg border border-subtle bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-ds-md font-semibold text-strong">
          Telas React <span className="font-normal text-muted">({filtered.length})</span>
        </h2>
        <div className="relative w-full sm:w-72">
          <SearchIcon
            size={16}
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted"
          />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar tela…"
            aria-label="Buscar tela React"
            className="pl-9"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="py-8 text-center text-ds-sm text-muted">
          Nenhuma medição de render recebida neste período.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-ds-sm">
            <thead>
              <tr className="border-b border-subtle text-ds-xs font-medium text-muted">
                <th className="py-2 pr-3">Tela</th>
                <th className="px-2 py-2">Fase</th>
                <th className="px-2 py-2 text-right">Renders</th>
                <th className="px-2 py-2 text-right">Típico (p50)</th>
                <th className="px-2 py-2 text-right">Problema (p95)</th>
                <th className="px-2 py-2 text-right">Acima de 16 ms</th>
                <th className="py-2 pl-2 text-right">Economia memo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-subtle">
              {filtered.map((row) => (
                <tr key={`${row.screen}:${row.phase}`} className="transition-colors hover:bg-hover">
                  <td className="py-2.5 pr-3">
                    <button
                      type="button"
                      onClick={() => onSelect(row.screen)}
                      className="focus-ring flex items-center gap-2 rounded text-left"
                    >
                      <LayersIcon size={16} className="text-brand" />
                      <span className="font-medium text-strong">{row.screen}</span>
                    </button>
                  </td>
                  <td className="px-2 py-2.5 text-ds-xs text-muted">{row.phase}</td>
                  <td className="px-2 py-2.5 text-right text-strong tabular-nums">
                    {row.renders.toLocaleString('pt-BR')}
                  </td>
                  <td className="px-2 py-2.5 text-right font-medium text-strong tabular-nums">
                    {formatDuration(row.typical_ms)}
                  </td>
                  <td className="px-2 py-2.5 text-right font-medium text-strong tabular-nums">
                    {formatDuration(row.problem_ms)}
                  </td>
                  <td
                    className={`px-2 py-2.5 text-right tabular-nums ${
                      row.slow_pct >= 15 ? 'font-semibold text-warning' : 'text-secondary'
                    }`}
                  >
                    {row.slow_pct}%
                  </td>
                  <td className="py-2.5 pl-2 text-right text-success tabular-nums">
                    {row.memo_saved_pct}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
