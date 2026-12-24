import Avatar from '../../../shared/ui/Avatar'
import Button from '../../../shared/ui/Button'
import type { User } from '../../auth/store/authStore'
import type { Proposal } from '../api/authorization'
import PermissionPicker from './PermissionPicker'
import ProposalOrigin from './ProposalOrigin'

export interface ProposalFormProps {
  user: User
  granted: string[]
  sending: 'approve' | 'deny' | null
  notice: string | null
  onToggle: (id: string) => void
  onDecide: (approve: boolean) => void
  onSwitchAccount: () => void
}

function Account({
  user,
  disabled,
  onSwitch
}: {
  user: User
  disabled: boolean
  onSwitch: () => void
}): React.JSX.Element {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-subtle bg-surface p-3">
      <Avatar name={user.display_name} avatarUrl={user.avatar_url} size={40} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-ds-sm font-semibold text-strong">{user.display_name}</p>
        <p className="truncate text-ds-sm text-muted">@{user.username}</p>
      </div>
      <Button variant="ghost" className="shrink-0" disabled={disabled} onClick={onSwitch}>
        Trocar de conta
      </Button>
    </div>
  )
}

/** O pedido para responder: quem pede, a conta, as permissões e a decisão. */
export default function ProposalForm({
  proposal,
  user,
  granted,
  sending,
  notice,
  onToggle,
  onDecide,
  onSwitchAccount
}: ProposalFormProps & { proposal: Proposal }): React.JSX.Element {
  const busy = sending !== null
  return (
    <div className="flex flex-col gap-5">
      <ProposalOrigin proposal={proposal} />
      <Account user={user} disabled={busy} onSwitch={onSwitchAccount} />
      <PermissionPicker
        title="O que ele vai poder fazer"
        permissions={proposal.scopes}
        granted={granted}
        disabled={busy}
        emptyHint="Marque pelo menos uma permissão para autorizar."
        onToggle={onToggle}
      />
      <p className="text-ds-sm text-muted">
        Dá para desligar quando quiser em Configurações &gt; Plugins &gt; MCP da Salinha.
      </p>
      {notice && (
        <p role="alert" className="text-ds-sm text-danger">
          {notice}
        </p>
      )}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button
          variant="ghost"
          size="lg"
          loading={sending === 'deny'}
          disabled={busy}
          onClick={() => onDecide(false)}
        >
          Recusar
        </Button>
        <Button
          size="lg"
          loading={sending === 'approve'}
          disabled={busy || granted.length === 0}
          onClick={() => onDecide(true)}
        >
          Autorizar
        </Button>
      </div>
    </div>
  )
}
