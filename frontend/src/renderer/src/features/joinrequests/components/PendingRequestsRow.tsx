import CloseButton from '../../../shared/ui/CloseButton'
import { UserPlusIcon } from '../../../shared/ui/icons'
import { useAuthStore } from '../../auth/store/authStore'
import { useServerSettingsStore } from '../../servers/store/serverSettingsStore'
import { pendingLabel } from '../lib/pendingLabel'
import { dismissedKey, useDismissedPendingStore } from '../store/dismissedPendingStore'
import { usePendingCountsStore } from '../store/pendingCountsStore'

/**
 * Topo da lista de canais: há gente esperando para entrar; abre a tela de responder.
 * Some sem pedidos, ou quando a pessoa dispensa (só para ela, até chegar pedido novo).
 */
function PendingRequestsRow({ serverId }: { serverId: string }): React.JSX.Element | null {
  const userId = useAuthStore((s) => s.user?.id ?? '')
  const count = usePendingCountsStore((s) => s.counts[serverId] ?? 0)
  const seen = useDismissedPendingStore((s) => s.seen[dismissedKey(userId, serverId)] ?? 0)
  const dismiss = useDismissedPendingStore((s) => s.dismiss)
  const openSettings = useServerSettingsStore((s) => s.openSettings)
  if (count <= seen) return null
  return (
    <div className="mx-2 mt-2 flex min-h-11 shrink-0 items-center rounded-md border border-danger/40 bg-danger/10 pr-1 transition-colors hover:bg-danger/20">
      <button
        type="button"
        onClick={() => openSettings('join-requests')}
        className="focus-ring flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left text-ds-sm font-semibold text-strong"
      >
        <UserPlusIcon className="h-5 w-5 shrink-0 text-danger" />
        <span className="min-w-0 flex-1 truncate">{pendingLabel(count)}</span>
      </button>
      <CloseButton
        label="Esconder até chegar pedido novo"
        onClick={() => dismiss(userId, serverId, count)}
      />
    </div>
  )
}

export default PendingRequestsRow
