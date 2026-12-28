import { numberLabel } from '../../../../../shared/lib/numberLabel'
import { FactCard } from '../../../../team/components/kit/FactCard'
import type { BreakdownRow, EventRow, LiveReport, WorstRow } from '../../../api/observability'
import { useSharedLiveReport } from '../../../hooks/liveReportContext'
import { pctLabel } from '../../../lib/panel/reportFormat'
import { worstLists } from '../../../lib/panel/worstByKind'
import { ReportSections, type ReportSection } from '../ReportSections'
import { ONLY_DEVS, PANEL_FAILED } from '../texts'
import { EventItem, LiveCard, WorstCard } from './SessionCards'

// As abas que só arrumam o relatório das lives (GET /obs/lives) de outro jeito.

function LiveSections({ days, sections }: { days: number; sections: (report: LiveReport) => ReportSection[] }) {
  return <ReportSections loaded={useSharedLiveReport(days)} failedText={PANEL_FAILED} forbidden={ONLY_DEVS} sections={sections} />
}

const worst = (title: string, empty: string, rows: WorstRow[]): ReportSection => ({ title, empty, items: rows.map((r) => ({ key: r.id, node: <WorstCard row={r} /> })) })

/** Aba Lives: as lives recentes e as piores sessões de live (quem transmite e quem assiste). */
export function LivesTab({ days }: { days: number }) {
  return (
    <LiveSections
      days={days}
      sections={(report) => [
        { title: 'Lives recentes', empty: 'Nenhuma live no período.', items: report.lives.map((r) => ({ key: r.id, node: <LiveCard row={r} /> })) },
        worst('Piores lives e por quê', 'Nenhuma live ruim no período.', worstLists(report).lives)
      ]}
    />
  )
}

/** Aba Chamadas: as piores sessões de voz das calls e o motivo provável. */
export function CallsTab({ days }: { days: number }) {
  return <LiveSections days={days} sections={(report) => [worst('Piores chamadas e por quê', 'Nenhuma chamada ruim no período.', worstLists(report).calls)]} />
}

const events = (title: string, empty: string, rows: EventRow[]): ReportSection => ({ title, empty, items: rows.map((e, i) => ({ key: `${e.at}-${i}`, node: <EventItem event={e} /> })) })

/** Aba Eventos: as quedas e falhas da voz do período inteiro e o que aconteceu por último. */
export function EventsTab({ days }: { days: number }) {
  return (
    <LiveSections
      days={days}
      sections={(report) => [
        ...(report.call_events ? [events('Quedas e falhas da voz (período inteiro)', 'Nenhuma queda ou falha de voz no período.', report.call_events)] : []),
        events('Eventos recentes', 'Nenhum evento no período.', report.events)
      ]}
    />
  )
}

const GROUPS: { key: keyof LiveReport['breakdown']; title: string }[] = [
  { key: 'os', title: 'Sistema' },
  { key: 'gpu', title: 'Placa de vídeo' },
  { key: 'codec', title: 'Codec' },
  { key: 'transport', title: 'Conexão (com as calls)' },
  { key: 'target', title: 'Plataforma (com as calls)' },
  { key: 'network', title: 'Rede do Android (com as calls)' },
  { key: 'device', title: 'Aparelho Android (com as calls)' },
  { key: 'surface', title: 'Fonte da live (monitor ou janela)' },
  { key: 'engine', title: 'Motor da live (nativo ou Chromium)' }
]

/** A média e, quando o servidor manda, a mediana por pessoa ao lado. */
function withMedian(average: number | null, median: number | null | undefined, label: (v: number | null) => string): string {
  return median == null ? label(average) : `${label(average)} · med. ${label(median)}`
}

function BreakdownCard({ row: r }: { row: BreakdownRow }) {
  return (
    <FactCard
      title={r.key}
      facts={[
        { label: 'Sessões', value: String(r.sessions) },
        { label: 'Pessoas', value: r.people === undefined ? '—' : String(r.people) },
        { label: 'Abaixo do alvo', value: withMedian(r.below_ratio, r.below_ratio_median, pctLabel) },
        { label: 'Congel./min', value: withMedian(r.freezes_per_min, r.freezes_per_min_median, (v) => numberLabel(v)) },
        { label: 'No processador', value: withMedian(r.software_ratio, r.software_ratio_median, pctLabel) }
      ]}
    />
  )
}

/** Aba Distribuição: as sessões por sistema, placa, codec, conexão, plataforma, rede e aparelho. */
export function BreakdownTab({ days }: { days: number }) {
  return (
    <LiveSections
      days={days}
      sections={({ breakdown }) =>
        GROUPS.map(({ key, title }, i) => ({
          title,
          hint: i === 0 ? 'Ao lado da média, a mediana por pessoa (cada pessoa pesa igual: quem assiste muito não puxa o número).' : undefined,
          empty: 'Sem dados no período.',
          items: (breakdown[key] ?? []).map((r) => ({ key: r.key, node: <BreakdownCard row={r} /> }))
        }))
      }
    />
  )
}
