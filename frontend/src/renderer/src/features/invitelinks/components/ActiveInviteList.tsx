import { useState } from 'react'
import { copyText } from '../../../shared/lib/clipboard'
import IconButton from '../../../shared/ui/IconButton'
import { CopyIcon, TrashIcon } from '../../../shared/ui/icons'
import ConfirmModal from '../../friends/components/ConfirmModal'
import { appInviteLink } from '../../servers/lib/appInviteLink'
import type { InviteLink } from '../api/inviteLinks'
import { expiryLabel, usesLabel } from '../lib/inviteOptions'

/** Os convites ativos: o código, quem criou, os usos, quando vence, copiar e revogar. */
export default function ActiveInviteList({
  links,
  now,
  showCreator,
  onRevoke
}: {
  links: InviteLink[]
  now: number
  /** Quem gerencia vê de quem é cada um; na lista dos meus, não precisa. */
  showCreator: boolean
  onRevoke: (linkId: string) => Promise<unknown>
}): React.JSX.Element {
  const [revoking, setRevoking] = useState<InviteLink | null>(null)
  return (
    <>
      <ul className="flex flex-col gap-2">
        {links.map((link) => (
          <li key={link.id} className="flex items-center gap-2 rounded-lg border border-subtle bg-fg/3 py-2 pl-3 pr-2">
            <div className="min-w-0 flex-1">
              <p className="truncate font-mono text-ds-sm font-medium text-strong">{link.code}</p>
              <p className="flex flex-wrap gap-x-3 text-ds-xs text-muted">
                {showCreator && <span className="min-w-0 truncate">Criado por {link.creator_name}</span>}
                <span>{usesLabel(link)}</span>
                <span>{expiryLabel(link.expires_at, now)}</span>
              </p>
            </div>
            <IconButton icon={CopyIcon} label={`Copiar o link ${link.code}`} onClick={() => void copyText(appInviteLink(link.code))} />
            <IconButton icon={TrashIcon} variant="danger" label={`Revogar o convite ${link.code}`} onClick={() => setRevoking(link)} />
          </li>
        ))}
      </ul>
      <ConfirmModal
        open={revoking !== null}
        title="Revogar convite?"
        confirmLabel="Revogar convite"
        onConfirm={async () => {
          if (revoking) await onRevoke(revoking.id)
        }}
        onClose={() => setRevoking(null)}
      >
        O link para de funcionar na hora. Quem já entrou por ele continua no servidor.
      </ConfirmModal>
    </>
  )
}
