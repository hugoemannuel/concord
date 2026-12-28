import type { RenderVersionRow } from '../../api/apmTypes'
import { formatCount, formatDuration, formatPct } from '../../lib/apmFormat'
import { targetName, versionName } from '../../lib/apmNames'
import { ScrollTable } from '../../../../shared/ui/ScrollTable'
import { NumberCell } from '../shared/SortableTable'

/** "O app está travando para quem?": por aparelho e versão, sem dizer de que pessoa. */
export function VersionsTable({ rows }: { rows: RenderVersionRow[] }): React.JSX.Element {
  if (rows.length === 0) {
    return (
      <p className="rounded-lg bg-surface p-3 text-ds-sm text-muted">
        Nenhuma versão medida neste período ainda.
      </p>
    )
  }
  return (
    <ScrollTable
      head={['Onde', 'Versão', 'Engasgaram', '95% em até', 'Pior caso', 'Desenhos']}
      label="Desempenho por versão do app"
    >
      {rows.map((v) => (
        <tr key={`${v.target}:${v.app_version}`}>
          <td className="text-strong">{targetName(v.target)}</td>
          <td>{versionName(v.app_version)}</td>
          <NumberCell>{formatPct(v.slow_pct)}</NumberCell>
          <NumberCell>{formatDuration(v.p95_ms)}</NumberCell>
          <NumberCell>{formatDuration(v.max_ms)}</NumberCell>
          <NumberCell>{formatCount(v.renders)}</NumberCell>
        </tr>
      ))}
    </ScrollTable>
  )
}
