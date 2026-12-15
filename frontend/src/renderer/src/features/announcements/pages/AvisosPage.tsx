import { Navigate } from 'react-router-dom'
import { EnvelopeIcon } from '../../../shared/ui/icons'
import { HUB_PATH } from '../../improvements/lib/hub'
import AvisosAdmin from '../components/AvisosAdmin'
import { useAvisosStore } from '../store/avisosStore'

export function AvisosAdminView(): React.JSX.Element {
  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-primary text-strong">
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-subtle px-4">
        <EnvelopeIcon className="size-6 text-brand" />
        <h1 className="text-ds-md font-bold text-strong">Avisos</h1>
      </header>
      <main className="flex-1 overflow-y-auto p-4 sm:p-6">
        <AvisosAdmin />
      </main>
    </div>
  )
}

/** Tela do time tech para enviar avisos (ADR 0093). Quem não é do time volta para Melhorias. */
function AvisosPage(): React.JSX.Element | null {
  const loaded = useAvisosStore((s) => s.loaded)
  const canManage = useAvisosStore((s) => s.canManage)
  if (!loaded) return null
  return canManage ? <AvisosAdminView /> : <Navigate to={HUB_PATH} replace />
}

export default AvisosPage
