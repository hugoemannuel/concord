import { useState } from 'react'
import Button from '../../../../shared/ui/Button'
import SectionHeader from '../../../../shared/ui/SectionHeader'
import type { ServerDetail, ServerRow } from '../../api/admin'
import { useServerAction, type ServerActionRunner } from '../../hooks/useServerAction'
import {
  SERVER_ACTION_LABELS,
  transferCandidates,
  visibleServerActions,
  type ServerActionKind
} from '../../lib/serverActions'
import { CleanServerModal } from './CleanServerModal'
import { DeleteServerModal } from './DeleteServerModal'
import { RenameServerModal } from './RenameServerModal'
import { RevokeInvitesModal } from './RevokeInvitesModal'
import { SuspendServerModal, type SuspendModalMode } from './SuspendServerModal'
import { TransferOwnerModal } from './TransferOwnerModal'

const noop = (): void => {}

function suspendMode(active: ServerActionKind | null): SuspendModalMode | null {
  return active === 'suspender' || active === 'reativar' ? active : null
}

function ServerActionModals({
  server,
  active,
  runner,
  onClose
}: {
  server: ServerDetail
  active: ServerActionKind | null
  runner: ServerActionRunner
  onClose: () => void
}): React.JSX.Element {
  const pending = runner.pending !== null
  return (
    <>
      <SuspendServerModal
        mode={suspendMode(active)}
        pending={pending}
        onSuspend={runner.suspend}
        onReactivate={runner.reactivate}
        onCancel={onClose}
      />
      <RenameServerModal
        open={active === 'renomear'}
        initialName={server.name}
        pending={pending}
        onSave={runner.rename}
        onCancel={onClose}
      />
      <CleanServerModal
        open={active === 'limpar'}
        profile={server.profile}
        pending={pending}
        onSave={runner.clean}
        onCancel={onClose}
      />
      <TransferOwnerModal
        open={active === 'transferir-posse'}
        candidates={transferCandidates(server)}
        pending={pending}
        onTransfer={runner.transferOwner}
        onCancel={onClose}
      />
      <RevokeInvitesModal
        open={active === 'revogar-convites'}
        pending={pending}
        onRevoke={runner.revokeInvites}
        onCancel={onClose}
      />
      <DeleteServerModal
        open={active === 'apagar'}
        serverName={server.name}
        pending={pending}
        onDelete={runner.remove}
        onCancel={onClose}
      />
    </>
  )
}

/** Seção de ações administrativas no detalhe do servidor. */
export function ServerActions({
  server,
  busy,
  onPatched = noop,
  onDeleted = noop
}: {
  server: ServerDetail
  /** O detalhe está recarregando: os botões esperam o dado novo. */
  busy: boolean
  onPatched?: (patch: Partial<ServerRow>) => void
  onDeleted?: () => void
}): React.JSX.Element {
  const [active, setActive] = useState<ServerActionKind | null>(null)
  const runner = useServerAction(server, onPatched, onDeleted)
  const actions = visibleServerActions(server)
  const locked = busy || runner.pending !== null

  return (
    <section
      aria-labelledby="admin-servidor-acoes"
      className="flex flex-col gap-2 border-t border-subtle pt-4"
    >
      <SectionHeader as="h3" id="admin-servidor-acoes">
        Ações
      </SectionHeader>
      {server.official && (
        <p className="text-ds-xs text-muted">
          Servidor oficial: suspender, transferir posse e apagar ficam desativados.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {actions.map((kind) => (
          <Button
            key={kind}
            variant="ghost"
            size="md"
            disabled={locked}
            onClick={() => !locked && setActive(kind)}
          >
            {SERVER_ACTION_LABELS[kind]}
          </Button>
        ))}
      </div>
      <ServerActionModals
        server={server}
        active={active}
        runner={runner}
        onClose={() => setActive(null)}
      />
    </section>
  )
}
