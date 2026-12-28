import { FactCard } from '../../../../team/components/kit/FactCard'
import { Notice } from '../../../../team/components/kit/LoadPane'
import { useLoad } from '../../../../team/hooks/useLoad'
import { fetchEngineReport, type EngineNote, type EngineReport, type EngineRow } from '../../../api/engineReport'
import { msLabel } from '../../../lib/panel/deviceFormat'
import { COMPARISON, engineLabel, fallsLabel, GAPS, mainGap, noteCells } from '../../../lib/panel/engineFormat'
import { numberLabel, pctLabel } from '../../../lib/panel/reportFormat'
import { ReportSections, type ReportSection } from '../ReportSections'
import { EngineCompare, type CompareLine } from './EngineCompare'

const load = (days: string): Promise<EngineReport> => fetchEngineReport(Number(days))

const TIME: readonly CompareLine[] = GAPS.map(({ gap, label }) => ({ label, value: (row) => pctLabel(row.gaps[gap]) }))

function NoteCard({ note }: { note: EngineNote }) {
  const [happened, what, reason] = noteCells(note)
  return (
    <FactCard
      title={happened}
      facts={[
        { label: 'Quando ou qual', value: what },
        { label: 'Motivo', value: reason },
        { label: 'Pessoas', value: String(note.people) },
        { label: 'Lives', value: String(note.lives) }
      ]}
    />
  )
}

/** As lives de um codificador, placa ou versão, num motor. */
function EngineCard({ row }: { row: EngineRow }) {
  return (
    <FactCard
      title={row.key}
      detail={engineLabel(row.engine)}
      facts={[
        { label: 'Lives', value: String(row.lives) },
        { label: 'Pessoas', value: String(row.people) },
        { label: 'Caíram', value: fallsLabel(row) },
        { label: 'Fps entregue ÷ escolhido', value: pctLabel(row.fps_ratio) },
        { label: 'Começou em', value: msLabel(row.start_ms) },
        { label: 'Codificador, por quadro', value: row.codec_ms === null ? '—' : `${numberLabel(row.codec_ms)} ms` },
        { label: 'O que mais tirou fps', value: mainGap(row) }
      ]}
    />
  )
}

const NO_LIVES = 'Nenhuma live do app no Windows no período.'

const compare = (title: string, lines: readonly CompareLine[], rows: EngineRow[]): ReportSection => ({
  title,
  empty: NO_LIVES,
  items: rows.length === 0 ? [] : [{ key: 'lado a lado', node: <EngineCompare lines={lines} rows={rows} /> }]
})

const group = (title: string, rows: EngineRow[]): ReportSection => ({
  title,
  empty: 'Sem dados no período.',
  items: rows.map((r) => ({ key: `${r.engine}-${r.key}`, node: <EngineCard row={r} /> }))
})

const sections = (report: EngineReport): ReportSection[] => [
  compare('Motor nativo e Chromium', COMPARISON, report.engines),
  ...(report.engines.length === 0 ? [] : [compare('Onde o fps se perde (% do tempo)', TIME, report.engines)]),
  {
    title: 'Quedas e recusas',
    empty: 'Nenhuma queda nem recusa no período.',
    items: report.notes.map((n) => ({ key: `${n.type}-${n.what}-${n.reason}`, node: <NoteCard note={n} /> }))
  },
  group('Por codificador', report.encoders),
  group('Por placa de vídeo', report.gpus),
  group('Por versão do app', report.versions)
]

/** Aba Motor da live: motor nativo e Chromium lado a lado e por que as lives caíram ou perderam fps (ADR 0136). */
export function EngineTab({ days }: { days: number }) {
  return (
    <ReportSections
      loaded={useLoad(load, String(days))}
      failedText="Não foi possível carregar os motores da live."
      forbidden="Só para devs."
      intro={() => <Notice>Só lives do app no Windows. O fps entregue não conta tela parada nem jogo que manda menos quadros que o escolhido.</Notice>}
      sections={sections}
    />
  )
}
