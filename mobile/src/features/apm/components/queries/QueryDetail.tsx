import { router } from 'expo-router'
import { Section, TileGrid } from '../../../team/components/kit/Blocks'
import { CodeBlock } from '../../../team/components/kit/CodeBlock'
import { FactCard } from '../../../team/components/kit/FactCard'
import { TimeChart } from '../../../team/components/kit/TimeChart'
import { apmItemRoute } from '../../../team/lib/teamArea'
import { fetchQueryDetail, type ApmRange, type QueryDetail as Detail } from '../../api/apm'
import { formatCount, formatDuration, formatPct, pointLabelFor } from '../../lib/apmFormat'
import type { ApmDetailProps } from '../../lib/viewProps'
import { DetailPane } from '../shared/DetailPane'
import { TermsHelp, type TermLabel } from '../shared/TermsHelp'
import { SERVER_SHARE } from './QueryCards'

const TERMS: readonly TermLabel[] = [
  { label: SERVER_SHARE, term: 'consultaTempo' },
  { label: 'Pedidos que a repetem', term: 'repetida' }
]

function Charts({ detail: d }: { detail: Detail }) {
  const shared = { times: d.timeline.map((p) => p.at), pointLabel: pointLabelFor(d.from, d.to) }
  return (
    <Section title="Ao longo do período">
      <TimeChart {...shared} title="Tempo médio" unit="ms" series={[{ label: 'Média', slot: 1, values: d.timeline.map((p) => p.avg_ms) }]} />
      <TimeChart {...shared} title="Vezes que rodou" unit="vezes" series={[{ label: 'Vezes', slot: 1, values: d.timeline.map((p) => p.calls) }]} />
    </Section>
  )
}

function UsedBy({ detail, range }: { detail: Detail; range: ApmRange }) {
  return (
    <Section title="Rotas que usam esta consulta">
      {detail.used_by.map((r) => (
        <FactCard
          key={r.route}
          title={r.route}
          facts={[
            { label: 'Tempo total', value: formatDuration(r.total_ms) },
            { label: 'Vezes', value: formatCount(r.calls) },
            { label: 'Média', value: formatDuration(r.avg_ms) },
            { label: 'Pior caso', value: formatDuration(r.max_ms) },
            { label: 'Máximo num pedido', value: formatCount(r.max_per_request) }
          ]}
          onPress={() => router.push(apmItemRoute('rotas', r.route, range))}
        />
      ))}
    </Section>
  )
}

/** Uma consulta: o texto (sem valores), quanto pesa, quando e quem a usa. */
export function QueryDetail(props: ApmDetailProps) {
  return (
    <DetailPane {...props} view="consultas" load={fetchQueryDetail} what="esta consulta" mono titleOf={(d) => d?.name ?? 'Consulta'}>
      {(d) => (
        <>
          <CodeBlock label="Texto da consulta" text={d.sql} />
          <TileGrid
            tiles={[
              { label: SERVER_SHARE, value: formatPct(d.db_share_pct) },
              { label: 'Vezes que rodou', value: formatCount(d.calls) },
              { label: 'Média', value: formatDuration(d.avg_ms) },
              { label: 'Pior caso', value: formatDuration(d.max_ms) },
              { label: 'Tempo total', value: formatDuration(d.total_ms) },
              { label: 'Pedidos que a usaram', value: formatCount(d.requests) },
              { label: 'Pedidos que a repetem', value: formatCount(d.repeated_requests) },
              { label: 'Máximo num pedido', value: formatCount(d.max_per_request) }
            ]}
          />
          <TermsHelp terms={TERMS} />
          <Charts detail={d} />
          <UsedBy detail={d} range={props.range} />
        </>
      )}
    </DetailPane>
  )
}
