import { Link } from 'react-router-dom'
import { fetchAttention, type ApmSummary } from '../../api/apm'
import { useApmData, type ApmData } from '../../hooks/useApmData'
import type { ApmView } from '../../lib/apmUrl'
import { DataBlock } from '../shared/DataBlock'
import { EmptyPeriod } from '../shared/EmptyPeriod'
import { Section } from '../shared/Section'
import { TotalsTiles } from '../shared/TotalsTiles'
import { TrafficCharts } from '../shared/TrafficCharts'
import { AttentionList } from './AttentionList'

/** "Está tudo bem agora?" e "o que eu arrumo primeiro?". */
export function OverviewView({
  summary,
  query,
  version,
  onOpen,
  onRetry
}: {
  summary: ApmData<ApmSummary>
  query: string
  version: number
  onOpen: (view: ApmView, item: string) => void
  onRetry: () => void
}): React.JSX.Element {
  const attention = useApmData(fetchAttention, query, version)
  return (
    <DataBlock state={summary} what="o resumo" onRetry={onRetry} tall>
      {(data) => {
        if (data.current.requests === 0) return <EmptyPeriod view="geral" />
        return (
          <>
            <Section title="Como está o servidor">
              <TotalsTiles current={data.current} previous={data.previous} />
            </Section>
            <Section
              title="O que arrumar primeiro"
              note="Só aparece o que tem dados suficientes para não ser acaso."
            >
              <DataBlock state={attention} what="os avisos" onRetry={onRetry}>
                {(items) => <AttentionList items={items} onOpen={onOpen} />}
              </DataBlock>
            </Section>
            <Section title="Ao longo do período">
              <TrafficCharts
                timeline={data.timeline}
                from={data.from}
                to={data.to}
                totals={data.current}
              />
            </Section>
            <p className="text-ds-sm text-muted">
              Processador, memória e disco da máquina ficam em{' '}
              <Link
                to="/observabilidade/servidor"
                className="focus-ring rounded text-brand hover:underline"
              >
                Observabilidade, aba Servidor
              </Link>
              .
            </p>
          </>
        )
      }}
    </DataBlock>
  )
}
