import { router } from 'expo-router'
import { LinkRow, Section } from '../../../team/components/kit/Blocks'
import { ScrollPane } from '../../../team/components/kit/ScrollPane'
import { observabilityRoute } from '../../../team/lib/teamArea'
import { fetchAttention, type ApmSummary } from '../../api/apm'
import { useApmData, type ApmData } from '../../hooks/useApmData'
import { windowQuery } from '../../lib/apmUrl'
import { totalsTiles } from '../../lib/tiles'
import type { ApmViewProps } from '../../lib/viewProps'
import { DataBlock, EmptyPeriod } from '../shared/DataBlock'
import { TrafficCharts } from '../shared/PeriodCharts'
import { Summary, TOTALS_TERMS } from '../shared/Summary'
import { AttentionList } from './AttentionList'

/** "Está tudo bem agora?" e "o que eu arrumo primeiro?". */
export function OverviewView({ range, version, onRetry, top, summary }: ApmViewProps & { summary: ApmData<ApmSummary> }) {
  const attention = useApmData(fetchAttention, windowQuery(range), version)
  return (
    <ScrollPane busy={summary.busy} onReload={onRetry}>
      {top}
      <DataBlock state={summary} what="o resumo" onRetry={onRetry}>
        {(data) =>
          data.current.requests === 0 ? (
            <EmptyPeriod view="geral" />
          ) : (
            <>
              <Section title="Como está o servidor">
                <Summary tiles={totalsTiles(data.current, data.previous)} compared={data.previous !== null} terms={TOTALS_TERMS} />
              </Section>
              <Section title="O que arrumar primeiro" hint="Só aparece o que tem dados suficientes para não ser acaso.">
                <DataBlock state={attention} what="os avisos" onRetry={onRetry}>
                  {(items) => <AttentionList items={items} range={range} />}
                </DataBlock>
              </Section>
              <Section title="Ao longo do período">
                <TrafficCharts timeline={data.timeline} from={data.from} to={data.to} totals={data.current} />
              </Section>
              <LinkRow title="Observabilidade, aba Servidor" detail="Processador, memória e disco da máquina" onPress={() => router.push(observabilityRoute('servidor'))} />
            </>
          )
        }
      </DataBlock>
    </ScrollPane>
  )
}
