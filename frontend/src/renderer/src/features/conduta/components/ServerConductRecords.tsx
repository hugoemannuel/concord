import { useEffect, useState } from 'react'
import Avatar from '../../../shared/ui/Avatar'
import Button from '../../../shared/ui/Button'
import SectionHeader from '../../../shared/ui/SectionHeader'
import { BanListSkeleton } from '../../../shared/ui/skeleton/layouts'
import { showToast } from '../../../shared/store/toastStore'
import ConfirmModal from '../../friends/components/ConfirmModal'
import type { ServerConductRecord } from '../api/conduta'
import { actionLabel, recordDate } from '../lib/conductText'
import { conductErrorMessage } from '../lib/conductForm'
import { useConductRecordsStore } from '../store/conductRecordsStore'
import ProofThumb from './ProofThumb'

export function RecordRow({
  serverId,
  record,
  onWithdraw
}: {
  serverId: string
  record: ServerConductRecord
  onWithdraw: (record: ServerConductRecord) => void
}): React.JSX.Element {
  const name = record.display_name || record.username
  return (
    <li className="flex flex-col gap-2 px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="flex min-w-0 items-center gap-3">
          <Avatar userId={record.user_id} name={name} avatarUrl={record.avatar_url} size={32} />
          <span className="min-w-0">
            <span className="block truncate text-ds-sm font-semibold text-strong">{name}</span>
            <span className="block truncate text-ds-xs text-muted">
              {actionLabel(record.action)} · {recordDate(record.created_at)}
              {record.hidden && ' · ocultado pelo time da Salinha'}
            </span>
          </span>
        </span>
        <Button variant="ghost" size="sm" className="shrink-0" onClick={() => onWithdraw(record)}>
          Retirar
        </Button>
      </div>
      <p className="whitespace-pre-wrap break-words text-ds-sm text-normal">{record.reason}</p>
      {record.proof_ids.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Provas">
          {record.proof_ids.map((id, i) => (
            <li key={id}>
              <ProofThumb serverId={serverId} proofId={id} index={i} />
            </li>
          ))}
        </ul>
      )}
    </li>
  )
}

/** A lista conforme o carregamento (sem efeitos: testável). */
export function RecordsBody({
  serverId,
  records,
  failed,
  onWithdraw
}: {
  serverId: string
  records: ServerConductRecord[] | undefined
  failed: boolean
  onWithdraw: (record: ServerConductRecord) => void
}): React.JSX.Element {
  if (failed) return <p className="text-ds-sm text-muted">Não foi possível carregar os registros.</p>
  if (!records) return <BanListSkeleton count={2} />
  if (records.length === 0) {
    return <p className="text-ds-sm text-muted">Nenhum registro de má conduta feito por este servidor.</p>
  }
  return (
    <ul className="divide-y divide-subtle rounded-lg border border-subtle">
      {records.map((r) => (
        <RecordRow key={r.id} serverId={serverId} record={r} onWithdraw={onWithdraw} />
      ))}
    </ul>
  )
}

/** Configurações › Banimentos: os registros de má conduta que este servidor fez, com Retirar. */
function ServerConductRecords({ serverId }: { serverId: string }): React.JSX.Element {
  const records = useConductRecordsStore((s) => s.byServer[serverId])
  const [failed, setFailed] = useState(false)
  const [withdrawing, setWithdrawing] = useState<ServerConductRecord | null>(null)

  useEffect(() => {
    useConductRecordsStore
      .getState()
      .load(serverId)
      .then(() => setFailed(false))
      .catch(() => setFailed(true))
  }, [serverId])

  const withdraw = async (record: ServerConductRecord): Promise<void> => {
    try {
      await useConductRecordsStore.getState().withdraw(serverId, record.id)
      showToast.success('Registro retirado.')
    } catch (err) {
      showToast.error(conductErrorMessage(err, 'Não foi possível retirar o registro.'))
    }
  }

  return (
    <section className="flex flex-col gap-3">
      <SectionHeader as="h3" count={records?.length}>
        Registros de má conduta
      </SectionHeader>
      <p className="text-ds-xs text-muted">
        Aparecem para a moderação de outro servidor quando a pessoa pede para entrar lá. Retire se foi engano ou se a
        pessoa foi perdoada.
      </p>
      <RecordsBody serverId={serverId} records={records} failed={failed} onWithdraw={setWithdrawing} />
      <ConfirmModal
        open={withdrawing !== null}
        title="Retirar registro"
        confirmLabel="Retirar"
        onClose={() => setWithdrawing(null)}
        onConfirm={() => (withdrawing ? withdraw(withdrawing) : undefined)}
      >
        <p>
          O registro e as provas são apagados e deixam de aparecer para outros servidores. Não dá para desfazer.
        </p>
      </ConfirmModal>
    </section>
  )
}

export default ServerConductRecords
