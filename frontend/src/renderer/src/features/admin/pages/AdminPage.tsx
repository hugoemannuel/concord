import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { TabBar } from '../../../shared/ui/TabBar'
import { RenderProfiler } from '../../apm/components/RenderProfiler'
import { LoadError, Loading } from '../components/LoadNotice'
import { useAdminAccess } from '../hooks/useAdminAccess'
import { ADMIN_PANEL_ID, adminTabId, adminTabPath, findAdminTab } from '../lib/adminRoute'
import { ADMIN_TABS } from '../lib/adminTabs'

function Centered({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <div className="flex h-full w-full items-center justify-center bg-primary p-6 text-center">
      {children}
    </div>
  )
}

/**
 * Painel do time (/admin/<aba>), só para o time tech (ADR 0097). Quem não é do
 * time vê "Página não encontrada." (a tela não revela o painel).
 */
function AdminPage(): React.JSX.Element {
  const { access, retry } = useAdminAccess()
  if (access === 'loading')
    return (
      <Centered>
        <Loading />
      </Centered>
    )
  if (access === 'not-found') {
    return (
      <Centered>
        <p className="text-ds-md text-muted">Página não encontrada.</p>
      </Centered>
    )
  }
  if (access === 'error') {
    return (
      <Centered>
        <LoadError text="Não foi possível carregar o painel." onRetry={retry} />
      </Centered>
    )
  }
  return <AdminPanel />
}

/** O painel em abas: as abas vêm do registro lib/adminTabs.tsx. */
export function AdminPanel(): React.JSX.Element {
  const { aba } = useParams()
  const navigate = useNavigate()
  const tab = findAdminTab(ADMIN_TABS, aba)
  if (!tab) return <Navigate to={adminTabPath(ADMIN_TABS[0].id)} replace />
  return (
    <div className="flex h-full w-full min-w-0 flex-col overflow-hidden bg-primary text-strong">
      <header className="flex min-h-14 shrink-0 flex-wrap items-center justify-between gap-2 px-4 py-2">
        <h1 className="text-ds-md font-semibold">Painel do time</h1>
        <Link
          to="/observabilidade"
          className="focus-ring rounded text-ds-sm text-brand hover:underline"
        >
          Observabilidade
        </Link>
      </header>
      <TabBar
        tabs={ADMIN_TABS}
        active={tab.id}
        onSelect={(id) => navigate(adminTabPath(id), { replace: true })}
        panelId={ADMIN_PANEL_ID}
        tabId={adminTabId}
        label="Seções do painel do time"
      />
      <main
        id={ADMIN_PANEL_ID}
        role="tabpanel"
        aria-labelledby={adminTabId(tab.id)}
        tabIndex={0}
        className="focus-ring-inset flex-1 overflow-y-auto p-4"
      >
        <div className="mx-auto flex max-w-6xl flex-col gap-6">
          <RenderProfiler id="AdminPanel">
            <tab.Component />
          </RenderProfiler>
        </div>
      </main>
    </div>
  )
}

export default AdminPage
