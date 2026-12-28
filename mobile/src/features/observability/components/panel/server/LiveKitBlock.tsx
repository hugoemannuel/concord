import { Section, TileGrid, type Tile } from '../../../../team/components/kit/Blocks'
import { ValueList } from '../../../../team/components/kit/FactCard'
import { Notice } from '../../../../team/components/kit/LoadPane'
import { TimeChart } from '../../../../team/components/kit/TimeChart'
import type { LiveReport, ServerPoint } from '../../../api/observability'
import { gapLine } from '../../../lib/panel/collectionGaps'
import { numberLabel } from '../../../lib/panel/reportFormat'
import { serverSummary } from '../../../lib/panel/serverSummary'
import { timeLabel } from '../../../lib/panel/timeLabel'

/** Banda, CPU e carga do LiveKit e da VPS no período. */
function LiveKitSection({ points }: { points: ServerPoint[] }) {
  const s = serverSummary(points)
  const common = { times: points.map((p) => p.at), pointLabel: timeLabel }
  const live = (pick: (p: ServerPoint) => number | null): (number | null)[] => points.map((p) => (p.up ? pick(p) : null))
  const tiles: Tile[] = [
    { label: 'Pico de saída', value: `${numberLabel(s.peakMbpsOut)} Mbps` },
    { label: 'Pico de pessoas', value: String(s.peakParticipants) },
    { label: 'Pico de CPU da VPS', value: `${numberLabel(s.peakHostCpu, 0)}%` },
    { label: 'Perda média na descida', value: `${numberLabel(s.avgLossOut)}%` }
  ]
  return (
    <Section title="LiveKit">
      {s.liveKitUp ? null : <Notice>O LiveKit não mandou métricas no período (falta o deploy com --infra?). A CPU da VPS aparece mesmo assim.</Notice>}
      <TileGrid tiles={tiles} />
      <TimeChart
        {...common}
        title="Banda do LiveKit"
        unit="Mbps"
        series={[
          { label: 'Saída', values: live((p) => p.mbps_out), slot: 1 },
          { label: 'Entrada', values: live((p) => p.mbps_in), slot: 2 }
        ]}
      />
      <TimeChart
        {...common}
        title="CPU"
        unit="%"
        series={[
          { label: 'VPS inteira', values: points.map((p) => p.host_cpu_pct), slot: 1 },
          { label: 'LiveKit (% de 1 vCPU)', values: live((p) => p.livekit_cpu_pct), slot: 2 }
        ]}
      />
    </Section>
  )
}

/** Minutos sem nenhuma linha do coletor e reinícios do LiveKit; nada num servidor de antes (sem os campos). */
function CollectionGaps({ report }: { report: LiveReport }) {
  const { collection_gaps: gaps, livekit_restarts: restarts } = report
  if (!gaps && !restarts) return null
  const rows = [
    ...(gaps ?? []).map((g) => ({ label: 'Sem coleta', value: gapLine(g) })),
    ...(restarts ?? []).map((r) => ({ label: 'LiveKit reiniciou', value: timeLabel(r.at) }))
  ]
  return (
    <Section title="Sem coleta e reinícios do LiveKit">
      {rows.length === 0 ? <Notice>Nenhum buraco na coleta e nenhum reinício do LiveKit no período.</Notice> : <ValueList rows={rows} />}
    </Section>
  )
}

export function LiveKitBlock({ report }: { report: LiveReport }) {
  return (
    <>
      <LiveKitSection points={report.server} />
      <CollectionGaps report={report} />
    </>
  )
}
