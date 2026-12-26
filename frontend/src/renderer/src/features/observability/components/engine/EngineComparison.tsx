import type { EngineRow } from '../../api/engine/engineReport'
import { COMPARISON, engineLabel, GAPS } from '../../lib/engine/engineFormat'
import { pctLabel } from '../../lib/reportFormat'
import { Panel, ScrollTable } from '../Panel'

const ENGINES = ['nativo', 'chromium']

interface Line {
  label: string
  value: (row: EngineRow) => string
}

const TIME: Line[] = GAPS.map(({ gap, label }) => ({
  label,
  value: (row) => pctLabel(row.gaps[gap])
}))

/** Uma linha por medida e uma coluna por motor. */
function SideBySide({
  title,
  lines,
  rows
}: {
  title: string
  lines: Line[]
  rows: EngineRow[]
}): React.JSX.Element {
  const engines = ENGINES.map((engine) => rows.find((row) => row.engine === engine))
  return (
    <Panel title={title}>
      <ScrollTable label={title} head={['', ...ENGINES.map(engineLabel)]}>
        {lines.map(({ label, value }) => (
          <tr key={label}>
            <td className="max-w-32 whitespace-normal text-strong sm:max-w-none">{label}</td>
            {engines.map((row, i) => (
              <td key={ENGINES[i]}>{row ? value(row) : '—'}</td>
            ))}
          </tr>
        ))}
      </ScrollTable>
    </Panel>
  )
}

/** Motor nativo × Chromium, e onde o tempo das lives ficou abaixo do fps escolhido. */
export function EngineComparison({ rows }: { rows: EngineRow[] }): React.JSX.Element {
  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <SideBySide title="Motor nativo e Chromium" lines={COMPARISON} rows={rows} />
      <SideBySide title="Onde o fps se perde (% do tempo)" lines={TIME} rows={rows} />
    </div>
  )
}
