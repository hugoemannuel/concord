import Avatar from '../../../shared/ui/Avatar'
import Button from '../../../shared/ui/Button'
import { agoLabel } from '../../errorReports/lib/errorPanelFormat'
import type { PendingJoinRequest } from '../api/joinRequests'
import { requesterName } from '../lib/joinRequestDecisions'
import ConductHistory from '../../conduta/components/ConductHistory'
import { profileCardHandler } from '../../profile/store/profileCardStore'

interface Props {
  serverId: string
  requests: PendingJoinRequest[]
  busyId: string | null
  now: Date
  onAccept: (r: PendingJoinRequest) => void
  onRefuse: (r: PendingJoinRequest) => void
}

/**
 * Os pedidos pendentes, com Aceitar e Recusar (no celular, os botões descem).
 * A foto e o nome abrem o perfil da pessoa.
 * Quem tem registro de má conduta mostra o histórico sem precisar abrir (no celular,
 * antes dos botões, para ser lido antes de decidir).
 */
function JoinRequestList({ serverId, requests, busyId, now, onAccept, onRefuse }: Props): React.JSX.Element {
  if (requests.length === 0) {
    return <p className="text-ds-sm text-muted">Nenhum pedido de entrada no momento.</p>
  }
  return (
    <ul className="divide-y divide-subtle rounded-lg border border-subtle">
      {requests.map((r) => {
        const name = requesterName(r)
        const busy = busyId === r.id
        return (
          <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <button
              type="button"
              aria-label={`Ver perfil de ${name}`}
              onClick={profileCardHandler(r.user_id, name, r.username, 'right')}
              className="focus-ring group/who -mx-2 flex min-h-11 min-w-0 cursor-pointer items-center gap-3 rounded-md px-2 py-1 text-left transition-colors hover:bg-fg/5"
            >
              <Avatar userId={r.user_id} name={name} avatarUrl={r.avatar_url} size={36} />
              <span className="min-w-0">
                <span className="block truncate text-ds-sm font-semibold text-strong group-hover/who:underline">{name}</span>
                <span className="block truncate text-ds-xs text-muted">
                  @{r.username} · pediu {agoLabel(r.created_at, now.getTime())}
                </span>
              </span>
            </button>
            <span className="flex w-full gap-2 max-sm:order-2 sm:w-auto">
              <Button variant="ghost" className="flex-1 sm:flex-none" disabled={busy} onClick={() => onRefuse(r)}>
                Recusar
              </Button>
              <Button variant="success" className="flex-1 sm:flex-none" loading={busy} onClick={() => onAccept(r)}>
                Aceitar
              </Button>
            </span>
            {(r.conduct_records ?? 0) > 0 && (
              <div className="w-full max-sm:order-1">
                <ConductHistory serverId={serverId} requestId={r.id} count={r.conduct_records ?? 0} />
              </div>
            )}
          </li>
        )
      })}
    </ul>
  )
}

export default JoinRequestList
