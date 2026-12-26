import type { EngineRow } from '../../api/engine/engineReport'
import { engineLabel, fallsLabel, mainGap } from '../../lib/engine/engineFormat'
import { msLabel } from '../../lib/device/deviceFormat'
import { numberLabel, pctLabel } from '../../lib/reportFormat'
import { Empty, Panel, ScrollTable } from '../Panel'

const HEAD = [
  'Motor',
  'Lives',
  'Pessoas',
  'Caíram',
  'Fps entregue ÷ escolhido',
  'Começou em',
  'Codificador, por quadro',
  'O que mais tirou fps'
]

/** As lives de cada codificador, placa ou versão, uma linha por motor. */
export function EngineTable({
  title,
  column,
  rows
}: {
  title: string
  column: string
  rows: EngineRow[]
}): React.JSX.Element {
  return (
    <Panel title={title}>
      {rows.length === 0 ? (
        <Empty>Sem dados no período.</Empty>
      ) : (
        <ScrollTable label={title} head={[column, ...HEAD]}>
          {rows.map((row) => (
            <tr key={`${row.engine}-${row.key}`}>
              <td className="max-w-56 whitespace-normal break-words text-strong">{row.key}</td>
              <td>{engineLabel(row.engine)}</td>
              <td>{row.lives}</td>
              <td>{row.people}</td>
              <td>{fallsLabel(row)}</td>
              <td>{pctLabel(row.fps_ratio)}</td>
              <td>{msLabel(row.start_ms)}</td>
              <td>{row.codec_ms === null ? '—' : `${numberLabel(row.codec_ms)} ms`}</td>
              <td>{mainGap(row)}</td>
            </tr>
          ))}
        </ScrollTable>
      )}
    </Panel>
  )
}
