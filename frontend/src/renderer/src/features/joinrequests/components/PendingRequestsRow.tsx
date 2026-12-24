import { UserPlusIcon } from '../../../shared/ui/icons'
import { useServerSettingsStore } from '../../servers/store/serverSettingsStore'
import { pendingLabel } from '../lib/pendingLabel'
import { usePendingCountsStore } from '../store/pendingCountsStore'

/** Topo da lista de canais: há gente esperando para entrar; abre a tela de responder. Some sem pedidos. */
function PendingRequestsRow({ serverId }: { serverId: string }): React.JSX.Element | null {
  const count = usePendingCountsStore((s) => s.counts[serverId] ?? 0)
  const openSettings = useServerSettingsStore((s) => s.openSettings)
  if (count === 0) return null
  return (
    <button
      type="button"
      onClick={() => openSettings('join-requests')}
      className="focus-ring mx-2 mt-2 flex min-h-11 cursor-pointer items-center gap-2 rounded-md border border-danger/40 bg-danger/10 px-2 py-1.5 text-left text-ds-sm font-semibold text-strong transition-colors hover:bg-danger/20"
    >
      <UserPlusIcon className="h-5 w-5 shrink-0 text-danger" />
      <span className="min-w-0 flex-1 truncate">{pendingLabel(count)}</span>
      <span className="shrink-0 text-ds-xs text-muted">Ver</span>
    </button>
  )
}

export default PendingRequestsRow
