import { StyleSheet, Text } from 'react-native'
import { colors, fontSize } from '../../../../../shared/theme/tokens'
import { Card, Tags } from '../../../../team/components/kit/Blocks'
import { FactCard } from '../../../../team/components/kit/FactCard'
import { Notice } from '../../../../team/components/kit/LoadPane'
import { useLoad } from '../../../../team/hooks/useLoad'
import { fetchDeviceReport, type DeviceBaselineRow, type DeviceReport, type DeviceVersionRow, type DeviceWorstRow } from '../../../api/deviceReport'
import { cpuLabel, deviceLine, gpuShortName, mbLabel, msLabel, perMinLabel, stateLabel, summaryLine, versionLabel } from '../../../lib/panel/deviceFormat'
import { ReportSections, type ReportSection } from '../ReportSections'

const load = (days: string): Promise<DeviceReport> => fetchDeviceReport(Number(days))

/** Uma pessoa com o app pesado ou travado e o motivo provável. */
function DeviceCard({ row }: { row: DeviceWorstRow }) {
  const numbers = deviceLine(row)
  return (
    <Card>
      <Text style={styles.name}>{row.username || '—'}</Text>
      <Text style={styles.muted}>{[row.os || '—', gpuShortName(row.gpu), versionLabel(row.app_version, row.target)].join(' · ')}</Text>
      <Tags items={row.reasons} tone="warning" />
      {numbers ? <Text style={styles.line}>{numbers}</Text> : null}
    </Card>
  )
}

function StateCard({ row: r }: { row: DeviceBaselineRow }) {
  return (
    <FactCard
      title={stateLabel(r.state)}
      facts={[
        { label: 'Linhas', value: r.samples.toLocaleString('pt-BR') },
        { label: 'Pessoas', value: String(r.people) },
        { label: 'CPU p50', value: cpuLabel(r.cpu_app_p50) },
        { label: 'CPU p90', value: cpuLabel(r.cpu_app_p90) },
        { label: 'Renderer p50', value: cpuLabel(r.cpu_renderer_p50) },
        { label: 'Memória p50', value: mbLabel(r.mem_app_p50) },
        { label: 'Memória p90', value: mbLabel(r.mem_app_p90) },
        { label: 'Atraso p95', value: msLabel(r.lag_p95_p50) }
      ]}
    />
  )
}

function VersionCard({ row: r }: { row: DeviceVersionRow }) {
  return (
    <FactCard
      title={versionLabel(r.app_version, r.target)}
      facts={[
        { label: 'Pessoas', value: String(r.people) },
        { label: 'CPU em call', value: cpuLabel(r.cpu_app_call) },
        { label: 'Memória', value: mbLabel(r.mem_app_mb) },
        { label: 'Atraso p95', value: msLabel(r.lag_p95_p50) },
        { label: 'Travadas', value: perMinLabel(r.long_ms_per_min) },
        { label: 'Janela parou', value: String(r.hangs) },
        { label: 'Sem aceleração', value: String(r.software_gpu_people) }
      ]}
    />
  )
}

const sections = ({ worst, baseline, versions }: DeviceReport): ReportSection[] => [
  {
    title: 'Aparelhos mais pesados ou travados',
    empty: 'Nenhum aparelho com problema no período.',
    items: worst.map((r) => ({ key: `${r.user_id}-${r.app_version}-${r.target}`, node: <DeviceCard row={r} /> }))
  },
  { title: 'Consumo típico por estado', empty: 'Sem dados no período.', items: baseline.map((r) => ({ key: r.state, node: <StateCard row={r} /> })) },
  { title: 'Por versão do app', empty: 'Sem dados no período.', items: versions.map((r) => ({ key: `${r.app_version}-${r.target}`, node: <VersionCard row={r} /> })) }
]

/** Aba Dispositivos: app pesado, travado ou sem aceleração, por pessoa, estado e versão (ADR 0069). */
export function DevicesTab({ days }: { days: number }) {
  return (
    <ReportSections
      loaded={useLoad(load, String(days))}
      failedText="Não foi possível carregar os aparelhos."
      forbidden="Só para devs."
      intro={(report) => <Notice>{summaryLine(report.people, report.samples)}</Notice>}
      sections={sections}
    />
  )
}

const styles = StyleSheet.create({
  name: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '600' },
  muted: { color: colors.textMuted, fontSize: fontSize.xs },
  line: { color: colors.textSecondary, fontSize: fontSize.sm, lineHeight: 20 }
})
