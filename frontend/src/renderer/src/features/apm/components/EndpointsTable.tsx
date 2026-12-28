import { useMemo, useState } from 'react'
import type { EndpointRow } from '../api/apm'
import { formatDuration } from '../lib/apmFormat'
import {
  filterAndSortEndpoints,
  type EndpointSortKey,
  type SortDir
} from '../lib/waterfall'
import Input from '../../../shared/ui/Input'
import {
  AlertCircleIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  DatabaseIcon,
  SearchIcon
} from '../../../shared/ui/icons'

function SignalBars({ level, max = 5, warn = false }: { level: number; max?: number; warn?: boolean }): React.JSX.Element {
  return (
    <span className="inline-flex items-end gap-0.5" aria-label={`${level} de ${max}`}>
      {Array.from({ length: max }, (_, idx) => {
        const active = idx < level
        const height = 5 + idx * 2.5
        return (
          <span
            key={idx}
            className={`w-1 rounded-full ${
              active ? (warn ? 'bg-warning' : 'bg-brand') : 'bg-fg/15'
            }`}
            style={{ height: `${height}px` }}
          />
        )
      })}
    </span>
  )
}

function SortButton({
  label,
  active,
  dir,
  onClick
}: {
  label: string
  active: boolean
  dir: SortDir
  onClick: () => void
}): React.JSX.Element {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`focus-ring inline-flex items-center gap-1 rounded px-1 py-0.5 text-ds-xs font-medium ${
        active ? 'text-strong' : 'text-muted hover:text-strong'
      }`}
    >
      <span>{label}</span>
      {active && (dir === 'asc' ? <ChevronUpIcon size={12} /> : <ChevronDownIcon size={12} />)}
    </button>
  )
}

/** Tabela de Endpoints estilo Skylight com busca, badges de N+1/DB e ordenação. */
export function EndpointsTable({
  rows,
  onSelect
}: {
  rows: EndpointRow[]
  onSelect: (row: EndpointRow) => void
}): React.JSX.Element {
  const [query, setQuery] = useState('')
  const [sortKey, setSortKey] = useState<EndpointSortKey>('agony')
  const [sortDir, setSortDir] = useState<SortDir>('desc')

  const filtered = useMemo(
    () => filterAndSortEndpoints(rows, query, sortKey, sortDir),
    [rows, query, sortKey, sortDir]
  )

  const toggleSort = (key: EndpointSortKey): void => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'))
    } else {
      setSortKey(key)
      setSortDir(key === 'route' ? 'asc' : 'desc')
    }
  }

  return (
    <section className="flex flex-col gap-3 rounded-lg border border-subtle bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-ds-md font-semibold text-strong">
          Endpoints <span className="font-normal text-muted">({filtered.length})</span>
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
            placeholder="Buscar endpoint…"
            aria-label="Buscar endpoint"
            className="pl-9"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="py-8 text-center text-ds-sm text-muted">
          Nenhum endpoint encontrado neste período.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-ds-sm">
            <thead>
              <tr className="border-b border-subtle">
                <th className="py-2 pr-3">
                  <SortButton
                    label="Nome"
                    active={sortKey === 'route'}
                    dir={sortDir}
                    onClick={() => toggleSort('route')}
                  />
                </th>
                <th className="px-2 py-2 text-ds-xs font-medium text-muted">Resposta</th>
                <th className="px-2 py-2 text-right">
                  <SortButton
                    label="Típico (p50)"
                    active={sortKey === 'typical'}
                    dir={sortDir}
                    onClick={() => toggleSort('typical')}
                  />
                </th>
                <th className="px-2 py-2 text-right">
                  <SortButton
                    label="Problema (p95)"
                    active={sortKey === 'problem'}
                    dir={sortDir}
                    onClick={() => toggleSort('problem')}
                  />
                </th>
                <th className="px-2 py-2 text-center">
                  <SortButton
                    label="Popularidade"
                    active={sortKey === 'popularity'}
                    dir={sortDir}
                    onClick={() => toggleSort('popularity')}
                  />
                </th>
                <th className="py-2 pl-2 text-center">
                  <SortButton
                    label="Agonia"
                    active={sortKey === 'agony'}
                    dir={sortDir}
                    onClick={() => toggleSort('agony')}
                  />
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-subtle">
              {filtered.map((row) => (
                <tr
                  key={`${row.route}:${row.response_kind}`}
                  className="transition-colors hover:bg-hover"
                >
                  <td className="py-2.5 pr-3">
                    <button
                      type="button"
                      onClick={() => onSelect(row)}
                      className="focus-ring flex w-full flex-wrap items-center gap-2 rounded text-left"
                    >
                      <span className="font-mono text-ds-xs font-medium text-strong">
                        {row.route}
                      </span>
                      {(row.has_n_plus_one || row.db_share_pct >= 50) && (
                        <span
                          className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-ds-xxs font-medium ${
                            row.has_n_plus_one
                              ? 'bg-danger/15 text-danger'
                              : 'bg-warning/15 text-warning'
                          }`}
                          title={
                            row.has_n_plus_one
                              ? `N+1 detectado em ${row.n_plus_one_pct}% dos pedidos`
                              : `${row.db_share_pct}% do tempo em banco`
                          }
                        >
                          <DatabaseIcon size={12} />
                          <span>{row.has_n_plus_one ? 'N+1' : `${row.db_share_pct}% DB`}</span>
                        </span>
                      )}
                      {row.errors > 0 && (
                        <span
                          className="inline-flex items-center gap-1 rounded bg-danger/15 px-1.5 py-0.5 text-ds-xxs font-medium text-danger"
                          title={`${row.errors} erros no período`}
                        >
                          <AlertCircleIcon size={12} />
                          <span>{row.errors}</span>
                        </span>
                      )}
                    </button>
                  </td>
                  <td className="px-2 py-2.5 text-ds-xs text-muted">{row.response_kind}</td>
                  <td className="px-2 py-2.5 text-right font-medium text-strong tabular-nums">
                    {formatDuration(row.typical_ms)}
                  </td>
                  <td className="px-2 py-2.5 text-right font-medium text-strong tabular-nums">
                    {formatDuration(row.problem_ms)}
                  </td>
                  <td className="px-2 py-2.5 text-center">
                    <SignalBars level={row.popularity} max={5} />
                  </td>
                  <td className="py-2.5 pl-2 text-center">
                    <SignalBars level={row.agony} max={4} warn={row.agony >= 3} />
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
