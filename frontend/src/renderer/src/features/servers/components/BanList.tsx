import { useState } from 'react'
import { unbanMember, type ServerBan } from '../api/servers'
import { showToast } from '../../../shared/store/toastStore'
import { actionErrorMessage } from '../lib/permissionErrors'
import Avatar from '../../../shared/ui/Avatar'
import Button from '../../../shared/ui/Button'
import { BanListSkeleton } from '../../../shared/ui/skeleton/layouts'
import { useBans } from '../hooks/useBans'
import { useConductRecordsStore } from '../../conduta/store/conductRecordsStore'
import { banRecordsOf } from '../../conduta/lib/conductText'
import { unbanAndWithdraw } from '../../conduta/lib/unban'
import UnbanDialog from '../../conduta/components/UnbanDialog'

const banName = (ban: ServerBan): string => ban.display_name || ban.username

export function BanRow({
  ban,
  hasRecord,
  busy,
  onUnban
}: {
  ban: ServerBan
  hasRecord: boolean
  busy: boolean
  onUnban: (ban: ServerBan) => void
}): React.JSX.Element {
  const name = banName(ban)
  return (
    <li className="flex items-center justify-between gap-4 px-4 py-3">
      <span className="flex min-w-0 items-center gap-3">
        <Avatar userId={ban.user_id} name={name} avatarUrl={ban.avatar_url} size={32} />
        <span className="min-w-0">
          <span className="block truncate text-ds-sm font-semibold text-strong">{name}</span>
          <span className="block truncate text-ds-xs text-muted">
            {ban.reason ? `Motivo: ${ban.reason}` : 'Sem motivo informado'}
          </span>
          {hasRecord && <span className="block text-ds-xs text-warning">Com registro de má conduta</span>}
        </span>
      </span>
      <Button variant="ghost" size="sm" className="shrink-0" disabled={busy} onClick={() => onUnban(ban)}>
        Desbanir
      </Button>
    </li>
  )
}

/** Quem está banido do servidor, com o motivo e o Desbanir (que pergunta do registro, se houver). */
function BanList({ serverId }: { serverId: string }): React.JSX.Element {
  const { bans, failed, retry, drop } = useBans(serverId)
  const records = useConductRecordsStore((s) => s.byServer[serverId])
  const [busyId, setBusyId] = useState<string | null>(null)
  const [asking, setAsking] = useState<ServerBan | null>(null)

  const unban = async (ban: ServerBan, recordIds: string[]): Promise<void> => {
    setBusyId(ban.user_id)
    try {
      const result = await unbanAndWithdraw(serverId, ban.user_id, recordIds, {
        unban: unbanMember,
        withdraw: useConductRecordsStore.getState().withdraw
      })
      drop(ban.user_id)
      showToast.success(`${banName(ban)} foi desbanido(a).`)
      if (result === 'withdraw_failed') showToast.error('Não foi possível retirar o registro de má conduta.')
    } catch (err) {
      showToast.error(actionErrorMessage(err, 'Não foi possível desbanir.'))
    } finally {
      setBusyId(null)
    }
  }
  const ask = (ban: ServerBan): void => {
    if (banRecordsOf(records, ban.user_id).length > 0) setAsking(ban)
    else void unban(ban, [])
  }

  if (failed) {
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="text-ds-sm text-muted">Não foi possível carregar os banimentos.</p>
        <Button variant="ghost" onClick={retry}>
          Tentar de novo
        </Button>
      </div>
    )
  }
  if (bans === null) return <BanListSkeleton />
  return (
    <>
      {bans.length === 0 ? (
        <p className="text-ds-sm text-muted">Ninguém está banido deste servidor.</p>
      ) : (
        <ul className="divide-y divide-subtle rounded-lg border border-subtle">
          {bans.map((ban) => (
            <BanRow
              key={ban.user_id}
              ban={ban}
              hasRecord={banRecordsOf(records, ban.user_id).length > 0}
              busy={busyId === ban.user_id}
              onUnban={ask}
            />
          ))}
        </ul>
      )}
      <UnbanDialog
        name={asking ? banName(asking) : null}
        onClose={() => setAsking(null)}
        onConfirm={async (withdraw) => {
          if (!asking) return
          setAsking(null)
          await unban(asking, withdraw ? banRecordsOf(records, asking.user_id).map((r) => r.id) : [])
        }}
      />
    </>
  )
}

export default BanList
