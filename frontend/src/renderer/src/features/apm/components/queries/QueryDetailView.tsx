import { fetchQueryDetail, type QueryDetail } from '../../api/apm'
import { useApmData } from '../../hooks/useApmData'
import {
  formatCount,
  formatDuration,
  formatPct,
  formatWhen,
  pointLabelFor
} from '../../lib/apmFormat'
import { itemQuery } from '../../lib/apmUrl'
import type { ApmViewProps } from '../../lib/viewProps'
import { LineChart } from '../../../../shared/ui/chart/LineChart'
import Fold from '../../../../shared/ui/Fold'
import { ScrollTable } from '../../../../shared/ui/ScrollTable'
import { TileGrid } from '../../../../shared/ui/StatTile'
import { DataBlock } from '../shared/DataBlock'
import { DetailHeader } from '../shared/DetailHeader'
import { ItemButton } from '../shared/ItemButton'
import { MetricTile } from '../shared/MetricTile'
import { Section } from '../shared/Section'
import { NumberCell } from '../shared/SortableTable'

/** Uma consulta: o texto (sem valores), quanto pesa, quando e quem a usa. */
export function QueryDetailView({
  url,
  version,
  onRetry,
  onOpen
}: Omit<ApmViewProps, 'onFilter'>): React.JSX.Element {
  const state = useApmData(fetchQueryDetail, itemQuery(url), version)
  return (
    <>
      <DetailHeader
        back="Todas as consultas"
        title={state.data?.name ?? 'Consulta'}
        mono
        onBack={() => onOpen('consultas', '')}
      />
      <DataBlock state={state} what="esta consulta" onRetry={onRetry} tall>
        {(detail) => <QueryBody detail={detail} onOpenRoute={(route) => onOpen('rotas', route)} />}
      </DataBlock>
    </>
  )
}

export function QueryBody({
  detail: d,
  onOpenRoute
}: {
  detail: QueryDetail
  onOpenRoute: (route: string) => void
}): React.JSX.Element {
  return (
    <>
      <pre
        tabIndex={0}
        aria-label="Texto da consulta"
        className="focus-ring max-h-64 overflow-auto rounded-lg bg-input p-3 font-mono text-ds-xs whitespace-pre-wrap text-normal"
      >
        {d.sql}
      </pre>
      <TileGrid>
        <MetricTile
          label="Parte do banco"
          term="consultaTempo"
          value={d.db_share_pct}
          format={formatPct}
        />
        <MetricTile label="Vezes que rodou" value={d.calls} format={formatCount} />
        <MetricTile label="Média" value={d.avg_ms} format={formatDuration} />
        <MetricTile label="Pior caso" value={d.max_ms} format={formatDuration} />
        <MetricTile label="Tempo total" value={d.total_ms} format={formatDuration} />
        <MetricTile label="Pedidos que a usaram" value={d.requests} format={formatCount} />
        <MetricTile
          label="Pedidos que a repetem"
          term="repetida"
          value={d.repeated_requests}
          format={formatCount}
        />
        <MetricTile label="Máximo num pedido" value={d.max_per_request} format={formatCount} />
      </TileGrid>
      <Section title="Ao longo do período">
        <QueryCharts detail={d} />
      </Section>
      <Section title="Rotas que usam esta consulta">
        <ScrollTable
          head={['Rota', 'Tempo total', 'Vezes', 'Média', 'Pior caso', 'Máximo num pedido']}
          label="Rotas que usam esta consulta"
        >
          {d.used_by.map((r) => (
            <tr key={r.route}>
              <td>
                <ItemButton item={r.route} onOpen={onOpenRoute}>
                  <span className="font-mono text-ds-xs">{r.route}</span>
                </ItemButton>
              </td>
              <NumberCell>{formatDuration(r.total_ms)}</NumberCell>
              <NumberCell>{formatCount(r.calls)}</NumberCell>
              <NumberCell>{formatDuration(r.avg_ms)}</NumberCell>
              <NumberCell>{formatDuration(r.max_ms)}</NumberCell>
              <NumberCell>{formatCount(r.max_per_request)}</NumberCell>
            </tr>
          ))}
        </ScrollTable>
      </Section>
    </>
  )
}

function QueryCharts({ detail: d }: { detail: QueryDetail }): React.JSX.Element {
  const shared = {
    times: d.timeline.map((p) => p.at),
    pointLabel: pointLabelFor(d.from, d.to),
    showRange: true
  }
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="grid min-w-0 gap-3 lg:grid-cols-2">
        <LineChart
          {...shared}
          title="Tempo médio"
          unit="ms"
          series={[{ label: 'Média', slot: 1, values: d.timeline.map((p) => p.avg_ms) }]}
        />
        <LineChart
          {...shared}
          title="Vezes que rodou"
          unit="vezes"
          series={[{ label: 'Vezes', slot: 1, values: d.timeline.map((p) => p.calls) }]}
        />
      </div>
      <Fold title="Ver os números em tabela">
        <ScrollTable
          head={['Quando', 'Vezes', 'Média', 'Tempo total']}
          label="A consulta, ponto a ponto"
          className="max-h-96"
        >
          {d.timeline.map((p) => (
            <tr key={p.at}>
              <td>{formatWhen(p.at)}</td>
              <td>{formatCount(p.calls)}</td>
              <td>{p.avg_ms === null ? '—' : formatDuration(p.avg_ms)}</td>
              <td>{formatDuration(p.total_ms)}</td>
            </tr>
          ))}
        </ScrollTable>
      </Fold>
    </div>
  )
}
