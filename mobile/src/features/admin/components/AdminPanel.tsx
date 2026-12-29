import { useState, type ComponentType } from 'react'
import { AvisosTab } from '../../announcements/components/admin/AvisosTab'
import { ApmTab } from '../../apm/components/ApmTab'
import { TabStrip } from '../../team/components/kit/TabStrip'
import { XpEventsTab } from '../../xpEvents/components/admin/XpEventsTab'
import { AuditTab } from './audit/AuditTab'
import { ApoioTab } from './envios/ApoioTab'
import { ComunicadosTab } from './envios/ComunicadosTab'
import { OverviewTab } from './overview/OverviewTab'
import { ServersTab } from './servers/ServersTab'
import { UsersTab } from './users/UsersTab'

/** As abas do painel do time: aba nova = uma linha aqui. O id é o mesmo do desktop (/admin/<id>). */
const TABS: { id: string; label: string; Component: ComponentType }[] = [
  { id: 'visao-geral', label: 'Visão geral', Component: OverviewTab },
  { id: 'usuarios', label: 'Usuários', Component: UsersTab },
  { id: 'servidores', label: 'Servidores', Component: ServersTab },
  { id: 'comunicados', label: 'Comunicados', Component: ComunicadosTab },
  { id: 'avisos', label: 'Avisos', Component: AvisosTab },
  { id: 'apoio', label: 'Apoio', Component: ApoioTab },
  { id: 'auditoria', label: 'Auditoria', Component: AuditTab },
  { id: 'desempenho', label: 'Desempenho', Component: ApmTab },
  { id: 'eventos-xp', label: 'Eventos de XP', Component: XpEventsTab }
]

/** O painel do time em abas; aba que não existe abre a primeira. */
export function AdminPanel({ initialTab }: { initialTab?: string }) {
  const [active, setActive] = useState(initialTab)
  const tab = TABS.find((t) => t.id === active) ?? TABS[0]
  return (
    <>
      <TabStrip label="Seções do painel do time" tabs={TABS} active={tab.id} onSelect={setActive} />
      <tab.Component key={tab.id} />
    </>
  )
}
