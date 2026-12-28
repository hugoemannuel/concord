import AuditTab from '../components/audit/AuditTab'
import ApoioTab from '../components/envios/ApoioTab'
import AvisosTab from '../components/envios/AvisosTab'
import ComunicadosTab from '../components/envios/ComunicadosTab'
import OverviewTab from '../components/overview/OverviewTab'
import ServersTab from '../components/servers/ServersTab'
import UsersTab from '../components/users/UsersTab'
import ApmTab from '../../apm/components/ApmTab'
import SalinhasAdminTab from '../../salinhasEmJogo/components/admin/SalinhasAdminTab'
import XpEventsAdminTab from '../../xpEvents/components/admin/XpEventsAdminTab'

// Registro das abas do painel do time /admin (ADR 0097).
// Aba nova = uma entrada aqui: `id` vira a URL (/admin/<id>), `label` é o texto
// da aba e `Component` busca os próprios dados. A primeira é a que abre sem id
// na URL.

export interface AdminTab {
  id: string
  label: string
  Component: React.ComponentType
}

export const ADMIN_TABS: AdminTab[] = [
  { id: 'visao-geral', label: 'Visão geral', Component: OverviewTab },
  { id: 'usuarios', label: 'Usuários', Component: UsersTab },
  { id: 'servidores', label: 'Servidores', Component: ServersTab },
  { id: 'comunicados', label: 'Comunicados', Component: ComunicadosTab },
  { id: 'avisos', label: 'Avisos', Component: AvisosTab },
  { id: 'apoio', label: 'Apoio', Component: ApoioTab },
  { id: 'auditoria', label: 'Auditoria', Component: AuditTab },
  { id: 'desempenho', label: 'Desempenho', Component: ApmTab },
  { id: 'eventos-xp', label: 'Eventos de XP', Component: XpEventsAdminTab },
  { id: 'salinhas', label: 'Salinhas em Jogo', Component: SalinhasAdminTab }
]
