import { useState, type ComponentType } from 'react'
import { ErrorsTab } from '../../../errorReports/components/panel/ErrorsTab'
import { PeriodPicker } from '../../../team/components/kit/PeriodPicker'
import { TabStrip } from '../../../team/components/kit/TabStrip'
import { UsageTab } from '../../../usage/components/panel/UsageTab'
import { DEFAULT_DAYS, daysIn, PERIODS } from '../../lib/panel/periods'
import { AlertsTab } from './AlertsTab'
import { DevicesTab } from './device/DevicesTab'
import { EngineTab } from './engine/EngineTab'
import { LiveReportProvider } from './LiveReportProvider'
import { BreakdownTab, CallsTab, EventsTab, LivesTab } from './lives/liveTabs'
import { ServerTab } from './server/ServerTab'

interface PanelTab {
  id: string
  label: string
  Component: ComponentType<{ days: number }>
  /** Os períodos da aba, quando não são os do painel. */
  periods?: readonly number[]
}

/** As abas do painel: aba nova = uma linha aqui. O id é o mesmo do desktop (/observabilidade/<id>). */
const TABS: PanelTab[] = [
  { id: 'lives', label: 'Lives', Component: LivesTab },
  { id: 'chamadas', label: 'Chamadas', Component: CallsTab },
  { id: 'servidor', label: 'Servidor', Component: ServerTab },
  { id: 'distribuicao', label: 'Distribuição', Component: BreakdownTab },
  { id: 'eventos', label: 'Eventos', Component: EventsTab },
  { id: 'erros', label: 'Erros', Component: ErrorsTab },
  { id: 'dispositivos', label: 'Dispositivos', Component: DevicesTab },
  { id: 'motor', label: 'Motor da live', Component: EngineTab },
  { id: 'alertas', label: 'Alertas', Component: AlertsTab },
  { id: 'uso', label: 'Uso', Component: UsageTab, periods: [7, 30] }
]

/** Painel de observabilidade: a aba, o período (o mesmo ao trocar de aba) e o relatório. */
export function ObservabilityPanel({ initialTab }: { initialTab?: string }) {
  const [active, setActive] = useState(initialTab)
  const [wanted, setWanted] = useState(DEFAULT_DAYS)
  const tab = TABS.find((t) => t.id === active) ?? TABS[0]
  const periods = tab.periods ?? PERIODS
  const days = daysIn(periods, wanted)
  return (
    <LiveReportProvider>
      <TabStrip label="Seções do painel" tabs={TABS} active={tab.id} onSelect={setActive} />
      <PeriodPicker periods={periods} days={days} onChange={setWanted} />
      <tab.Component key={tab.id} days={days} />
    </LiveReportProvider>
  )
}
