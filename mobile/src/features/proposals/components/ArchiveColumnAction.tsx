import { useState } from 'react'
import { Button } from '../../../shared/ui/Button'
import { ConfirmSheet } from '../../../shared/ui/ConfirmSheet'
import type { ArchivableStatus } from '../api/archive'
import type { ProposalStatus } from '../api/proposals'
import { archiveAllMessage, archiveCountLabel } from '../lib/archive'
import { archiveAllWithToast } from '../store/archiveActions'
import { useProposalStore } from '../store/proposalStore'

const isArchivable = (status: ProposalStatus): status is ArchivableStatus => status === 'done' || status === 'rejected'

/** "Arquivar concluídas" no alto da coluna (só o time tech; e só com cards). Conta a coluna inteira, não só o que a busca mostra. */
export function ArchiveColumnAction({ status }: { status: ProposalStatus }) {
  const isTech = useProposalStore((s) => s.isTech)
  const count = useProposalStore((s) => s.proposals.filter((p) => p.status === status).length)
  const [confirming, setConfirming] = useState(false)
  if (!isTech || count === 0 || !isArchivable(status)) return null
  const label = archiveCountLabel(status, count)
  return (
    <>
      <Button title={label} variant="secondary" onPress={() => setConfirming(true)} />
      {confirming ? (
        <ConfirmSheet title={`${label}?`} confirmLabel={label} tone="primary" onConfirm={async () => void (await archiveAllWithToast(status))} onClose={() => setConfirming(false)}>
          {archiveAllMessage(status, count)}
        </ConfirmSheet>
      ) : null}
    </>
  )
}
