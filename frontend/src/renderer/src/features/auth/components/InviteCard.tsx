import ServerIcon from '../../../shared/ui/ServerIcon'
import type { InvitePreview } from '../../servers/api/invites'

/** Cartão do convite no topo do login/cadastro: para qual servidor a pessoa foi chamada. */
function InviteCard({ preview }: { preview: InvitePreview }): React.JSX.Element {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-dashed border-normal bg-surface p-3">
      <ServerIcon
        name={preview.name}
        iconUrl={preview.icon_url}
        size="xl"
        shape="xl"
        className="!size-12"
      />
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-ds-sm text-secondary">Te chamaram pra</span>
        <b className="truncate text-ds-lg text-strong">{preview.name}</b>
        <span className="flex items-center gap-1.5 text-ds-sm text-muted">
          <span className="size-2 rounded-full bg-success" aria-hidden="true" />
          {preview.online_count} online · {preview.member_count} membros
        </span>
      </div>
    </div>
  )
}

export default InviteCard
