import type { ServerDetail } from '../../../api/admin'
import type { ServerActionRunner } from '../../../hooks/useServerAction'
import { allServerProfileEmpty, serverCleanOptions, toggleServerCleanItem, transferCandidates, validateCleanServerForm, type ServerActionKind } from '../../../lib/serverActions'
import { CleanItemsSheet } from '../../moderation/CleanItemsSheet'
import { DeleteServerSheet } from './DeleteServerSheet'
import { RenameServerSheet } from './RenameServerSheet'
import { RevokeInvitesSheet } from './RevokeInvitesSheet'
import { ReactivateServerSheet, SuspendServerSheet } from './SuspendServerSheet'
import { TransferOwnerSheet } from './TransferOwnerSheet'

interface ServerActionSheetProps {
  kind: ServerActionKind
  server: ServerDetail
  runner: ServerActionRunner
  onClose: () => void
}

/** A folha da ação escolhida no detalhe do servidor. */
export function ServerActionSheet({ kind, server, runner, onClose }: ServerActionSheetProps) {
  const base = { subject: `Servidor: ${server.name}`, pending: runner.pending !== null, onClose }
  switch (kind) {
    case 'suspender':
      return <SuspendServerSheet {...base} onSuspend={runner.suspend} />
    case 'reativar':
      return <ReactivateServerSheet {...base} onReactivate={runner.reactivate} />
    case 'renomear':
      return <RenameServerSheet {...base} initialName={server.name} onSave={runner.rename} />
    case 'transferir-posse':
      return <TransferOwnerSheet {...base} candidates={transferCandidates(server)} onTransfer={runner.transferOwner} />
    case 'revogar-convites':
      return <RevokeInvitesSheet {...base} onRevoke={runner.revokeInvites} />
    case 'apagar':
      return <DeleteServerSheet {...base} serverName={server.name} onDelete={runner.remove} />
    case 'limpar':
      return (
        <CleanItemsSheet
          {...base}
          title="Limpar itens do servidor"
          text="Escolha o que remover do visual e do cartão deste servidor."
          options={serverCleanOptions(server.profile)}
          allEmpty={allServerProfileEmpty(server.profile)}
          toggle={toggleServerCleanItem}
          validate={validateCleanServerForm}
          onSave={runner.clean}
        />
      )
  }
}
