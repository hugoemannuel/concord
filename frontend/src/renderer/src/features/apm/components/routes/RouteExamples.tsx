import { useMemo, useState } from 'react'
import type { ApmTrace, EndpointDetail } from '../../api/apmTypes'
import { formatDuration, formatWhen } from '../../lib/apmFormat'
import { filterTracesBySelection, selectionForPreset } from '../../lib/histogramRange'
import { queriesLabel, traceKind } from '../../lib/routeDetail'
import { DistributionChart } from '../shared/DistributionChart'
import { Section } from '../shared/Section'
import { EventSequence } from './EventSequence'

/** Quanto tempo os pedidos levaram e, da faixa escolhida, os exemplos guardados. */
export function RouteExamples({ detail }: { detail: EndpointDetail }): React.JSX.Element {
  const [selection, setSelection] = useState(() => selectionForPreset(detail.distribution, 'all'))
  const [chosen, setChosen] = useState<number | null>(null)
  const traces = useMemo(
    () => filterTracesBySelection(detail.traces, detail.distribution, selection),
    [detail.traces, detail.distribution, selection]
  )
  const active = traces.find((t) => t.id === chosen) ?? traces[0]
  return (
    <>
      <Section
        title="Quanto tempo os pedidos levaram"
        note="Clique nas barras para ver só os exemplos daquela faixa."
      >
        <DistributionChart
          bars={detail.distribution}
          unit="pedidos"
          selection={selection}
          onChange={setSelection}
        />
      </Section>
      <Section title="Exemplos de pedidos" term="exemplos">
        {active ? (
          <>
            <ul className="flex max-h-64 flex-col gap-1 overflow-y-auto">
              {traces.map((t) => (
                <li key={t.id}>
                  <ExampleButton
                    trace={t}
                    active={t.id === active.id}
                    onClick={() => setChosen(t.id)}
                  />
                </li>
              ))}
            </ul>
            <EventSequence key={active.id} trace={active} />
          </>
        ) : (
          <p className="rounded-lg bg-surface p-6 text-center text-ds-sm text-muted">
            {detail.traces.length > 0
              ? 'Nenhum exemplo guardado nesta faixa de tempo.'
              : 'Nenhum exemplo desta rota neste período. Eles entram de 5 em 5 minutos.'}
          </p>
        )}
      </Section>
    </>
  )
}

function ExampleButton({
  trace,
  active,
  onClick
}: {
  trace: ApmTrace
  active: boolean
  onClick: () => void
}): React.JSX.Element {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`focus-ring-inset flex min-h-10 w-full cursor-pointer flex-wrap items-center gap-x-3 rounded-md px-3 py-1.5 text-left text-ds-sm transition-colors ${
        active ? 'bg-brand/20 text-strong' : 'bg-surface text-normal hover:bg-hover'
      }`}
    >
      <span className="w-14 font-medium text-strong tabular-nums">
        {formatDuration(trace.total_ms)}
      </span>
      <span className={trace.status >= 500 ? 'text-danger' : ''}>{traceKind(trace)}</span>
      <span className="text-muted">{queriesLabel(trace.query_count)}</span>
      {trace.has_n_plus_one && <span className="text-warning">repete consulta</span>}
      <span className="ml-auto text-ds-xs text-muted tabular-nums">
        {formatWhen(trace.captured_at)}
      </span>
    </button>
  )
}
