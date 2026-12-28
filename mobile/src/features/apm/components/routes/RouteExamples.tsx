import { useState } from 'react'
import { Section } from '../../../team/components/kit/Blocks'
import { FactCard } from '../../../team/components/kit/FactCard'
import { Notice } from '../../../team/components/kit/LoadPane'
import type { ApmTrace, EndpointDetail } from '../../api/apmTypes'
import { formatDuration, formatWhen } from '../../lib/apmFormat'
import { filterTracesBySelection, selectionForPreset } from '../../lib/histogramRange'
import { queriesLabel, traceKind } from '../../lib/routeDetail'
import { DistributionChart } from '../shared/DistributionChart'
import { TermsHelp } from '../shared/TermsHelp'
import { EventSequence } from './EventSequence'

/** Um pedido guardado; tocar abre a sequência dele ali mesmo. */
function ExampleCard({ trace, open, onPress }: { trace: ApmTrace; open: boolean; onPress: () => void }) {
  return (
    <>
      <FactCard
        title={`${formatDuration(trace.total_ms)}, ${traceKind(trace)}`}
        detail={formatWhen(trace.captured_at)}
        facts={[{ label: 'Banco', value: `${queriesLabel(trace.query_count)}${trace.has_n_plus_one ? ', repete consulta' : ''}`, tone: trace.has_n_plus_one ? 'warning' : undefined }]}
        onPress={onPress}
      />
      {open ? <EventSequence trace={trace} /> : null}
    </>
  )
}

/** Quanto tempo os pedidos levaram e, da faixa escolhida, os exemplos guardados. */
export function RouteExamples({ detail }: { detail: EndpointDetail }) {
  const [selection, setSelection] = useState(() => selectionForPreset(detail.distribution, 'all'))
  const [open, setOpen] = useState<number | null>(null)
  const traces = filterTracesBySelection(detail.traces, detail.distribution, selection)
  return (
    <>
      <Section title="Quanto tempo os pedidos levaram" hint="Toque nas barras para ver só os exemplos daquela faixa.">
        <DistributionChart bars={detail.distribution} unit="pedidos" selection={selection} onChange={setSelection} />
      </Section>
      <Section title="Exemplos de pedidos">
        <TermsHelp terms={[{ label: 'Exemplos de pedidos', term: 'exemplos' }]} />
        {traces.length === 0 ? (
          <Notice>{detail.traces.length > 0 ? 'Nenhum exemplo guardado nesta faixa de tempo.' : 'Nenhum exemplo desta rota neste período. Eles entram de 5 em 5 minutos.'}</Notice>
        ) : null}
        {traces.map((t) => (
          <ExampleCard key={t.id} trace={t} open={t.id === open} onPress={() => setOpen(t.id === open ? null : t.id)} />
        ))}
      </Section>
    </>
  )
}
