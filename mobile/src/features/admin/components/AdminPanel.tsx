import { useState, type ComponentType } from 'react'
import { TabStrip } from '../../team/components/kit/TabStrip'
import { AuditTab } from './audit/AuditTab'
import { OverviewTab } from './overview/OverviewTab'
import { ServersTab } from './servers/ServersTab'
import { UsersTab } from './users/UsersTab'

/** As abas do painel do time: aba nova = uma linha aqui. O id é o mesmo do desktop (/admin/<id>). */
const TABS: { id: string; label: string; Component: ComponentType }[] = [
  { id: 'visao-geral', label: 'Visão geral', Component: OverviewTab },
  { id: 'usuarios', label: 'Usuários', Component: UsersTab },
  { id: 'servidores', label: 'Servidores', Component: ServersTab },
  { id: 'auditoria', label: 'Auditoria', Component: AuditTab }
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
