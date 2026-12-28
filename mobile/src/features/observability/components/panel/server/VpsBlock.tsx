import { Section, TileGrid, type Tile } from '../../../../team/components/kit/Blocks'
import { ValueList } from '../../../../team/components/kit/FactCard'
import { Notice } from '../../../../team/components/kit/LoadPane'
import { TimeChart } from '../../../../team/components/kit/TimeChart'
import type { ServerReport } from '../../../api/serverReport'
import { numberLabel } from '../../../lib/panel/reportFormat'
import { ageLabel, bytesLabel, hostSummary, mbps } from '../../../lib/panel/serverHealth'
import { timeLabel } from '../../../lib/panel/timeLabel'
import { LastCollected } from './LastCollected'

type Host = ServerReport['host']
type HostMinute = NonNullable<Host['latest']>

const pct = (v: number | null): string => `${numberLabel(v, 0)}%`
const warnIf = (warn: boolean): Tile['tone'] => (warn ? 'warning' : undefined)

function vpsTiles(host: Host, latest: HostMinute, now: number): Tile[] {
  const s = hostSummary(host, now)
  return [
    { label: 'CPU agora', value: pct(latest.cpu_pct), hint: `pico ${pct(s.cpuPeak)}`, tone: warnIf(s.warn.cpu) },
    { label: 'Steal (pico)', value: pct(s.stealPeak), hint: 'CPU tomada por outras VPS', tone: warnIf(s.warn.steal) },
    { label: 'RAM usada', value: pct(latest.mem_used_pct), hint: `swap ${numberLabel(latest.swap_used_mb, 0)} MB`, tone: warnIf(s.warn.memory) },
    { label: 'Disco usado', value: pct(latest.disk_used_pct), hint: `${bytesLabel(latest.disk_free_bytes)} livres`, tone: warnIf(s.warn.disk) },
    { label: 'Rede agora', value: `${numberLabel(mbps(latest.net_tx_bps))} Mbps`, hint: `saindo; entrando ${numberLabel(mbps(latest.net_rx_bps))} Mbps` },
    {
      label: 'Último backup',
      value: ageLabel(latest.backup_at, now),
      hint: latest.backup_at ? bytesLabel(latest.backup_bytes) : 'nenhum backup encontrado',
      tone: warnIf(s.warn.backup)
    },
    { label: 'Ligada desde', value: latest.boot_at ? timeLabel(latest.boot_at) : '—', hint: `carga ${numberLabel(latest.load1, 2)}` },
    { label: 'Banco', value: bytesLabel(latest.db_size_bytes), hint: `${numberLabel(latest.db_connections, 0)} conexões` }
  ]
}

function VpsCharts({ series }: { series: Host['series'] }) {
  const common = { times: series.map((p) => p.at), pointLabel: timeLabel }
  return (
    <>
      <TimeChart
        {...common}
        title="CPU da VPS"
        unit="%"
        series={[
          { label: 'Uso', values: series.map((p) => p.cpu_pct), slot: 1 },
          { label: 'Steal (pior minuto)', values: series.map((p) => p.steal_pct), slot: 2 }
        ]}
      />
      <TimeChart
        {...common}
        title="Memória"
        unit="%"
        series={[
          { label: 'RAM usada', values: series.map((p) => p.mem_used_pct), slot: 1 },
          { label: 'Disco usado', values: series.map((p) => p.disk_used_pct), slot: 2 }
        ]}
      />
      <TimeChart
        {...common}
        title="Rede"
        unit="Mbps"
        series={[
          { label: 'Saída', values: series.map((p) => mbps(p.net_tx_bps)), slot: 1 },
          { label: 'Entrada', values: series.map((p) => mbps(p.net_rx_bps)), slot: 2 }
        ]}
      />
      <TimeChart
        {...common}
        title="CPU dos processos"
        unit="%"
        series={[
          { label: 'Backend', values: series.map((p) => p.backend_cpu_pct), slot: 1 },
          { label: 'Postgres', values: series.map((p) => p.postgres_cpu_pct), slot: 2 }
        ]}
      />
    </>
  )
}

/** A máquina: CPU (com steal), RAM e swap, disco, rede, backup, boot e banco. */
export function VpsBlock({ host, now }: { host: Host; now: number }) {
  if (!host.latest) {
    return (
      <Section title="VPS">
        <Notice>Sem métricas da VPS no período.</Notice>
      </Section>
    )
  }
  return (
    <>
      <Section title="VPS">
        <LastCollected minute={host.latest.minute} now={now} />
        <TileGrid tiles={vpsTiles(host, host.latest, now)} />
        <VpsCharts series={host.series} />
      </Section>
      {host.tables.length > 0 ? (
        <Section title="Maiores tabelas">
          <ValueList rows={host.tables.map((t) => ({ label: t.name, value: bytesLabel(t.bytes) }))} />
        </Section>
      ) : null}
    </>
  )
}
