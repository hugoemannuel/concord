import type { CallHealthRow } from '../api/observability'
import { numberLabel, pctLabel, platformName } from '../lib/reportFormat'
import { Empty, Panel, ScrollTable } from './Panel'

const HEAD = [
  'App',
  'Pessoas',
  'Chamadas',
  'Horas',
  'Voz ruim',
  'Reconexões por hora',
  'Não conectou ou caiu',
  'Entrar (típico)',
  'Entrar (1 em cada 10)'
]

const secondsLabel = (ms: number | null): string =>
  ms === null ? '—' : `${numberLabel(ms / 1000)} s`

/** Frações pequenas: "0,3%", não "0%". */
const smallPct = (ratio: number | null): string =>
  ratio !== null && ratio < 0.1 ? `${numberLabel(ratio * 100)}%` : pctLabel(ratio)

/** A voz de cada app e das versões mais novas dele: a última piorou? */
export function CallHealthTable({ rows }: { rows: CallHealthRow[] }): React.JSX.Element {
  return (
    <Panel title="Voz por app e versão">
      <p className="text-ds-sm text-muted">
        Voz ruim é o tempo com áudio sintetizado de 3% ou mais, ou perda de 5% ou mais. Versão com
        menos de 5 pessoas não aparece.
      </p>
      {rows.length === 0 ? (
        <Empty>Nenhuma chamada no período.</Empty>
      ) : (
        <ScrollTable label="Voz por app e versão" head={HEAD}>
          {rows.map((r) => (
            <tr key={`${r.target}-${r.version}`}>
              <td className={r.version ? 'pl-6! text-normal' : 'font-medium text-strong'}>
                {r.version || platformName(r.target)}
              </td>
              <td>{r.people}</td>
              <td>{r.calls}</td>
              <td>{numberLabel(r.hours, 0)}</td>
              <td>{smallPct(r.bad_ratio)}</td>
              <td>{numberLabel(r.reconnects_per_hour, 2)}</td>
              <td>{smallPct(r.failed_ratio)}</td>
              <td>{secondsLabel(r.connect_p50_ms)}</td>
              <td>{secondsLabel(r.connect_p90_ms)}</td>
            </tr>
          ))}
        </ScrollTable>
      )}
    </Panel>
  )
}
