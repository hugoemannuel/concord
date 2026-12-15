import { useState } from 'react'
import Button from '../../../../shared/ui/Button'
import SectionHeader from '../../../../shared/ui/SectionHeader'
import type { UserDetail } from '../../api/admin'
import { useUserAction } from '../../hooks/useUserAction'
import {
  ACTION_COPY,
  noActionsReason,
  visibleActions,
  type UserActionKind
} from '../../lib/userActions'
import { ConfirmActionModal } from './ConfirmAction'

/** Os botões de ação na conta; cada um pede confirmação antes. */
export function UserActions({
  user,
  myId,
  busy,
  onDone
}: {
  user: UserDetail
  myId: string | null
  /** O detalhe está recarregando: os botões esperam o dado novo. */
  busy: boolean
  onDone: (kind: UserActionKind) => void
}): React.JSX.Element {
  const [confirming, setConfirming] = useState<UserActionKind | null>(null)
  const [reason, setReason] = useState('')
  const { pending, run } = useUserAction(user.id, onDone)
  const actions = visibleActions(user, myId)
  const blocked = noActionsReason(user, myId)
  const locked = busy || pending !== null
  const ask = (kind: UserActionKind): void => {
    if (locked) return
    setReason('')
    setConfirming(kind)
  }
  const confirm = async (): Promise<void> => {
    const kind = confirming
    if (!kind || pending !== null) return
    // Fecha só o modal desta ação (nunca um aberto depois).
    if (await run(kind, reason)) setConfirming((open) => (open === kind ? null : open))
  }
  return (
    <section
      aria-labelledby="admin-acoes"
      className="flex flex-col gap-2 border-t border-subtle pt-4"
    >
      <SectionHeader as="h3" id="admin-acoes">
        Ações
      </SectionHeader>
      {blocked && <p className="text-ds-sm text-muted">{blocked}</p>}
      <div className="flex flex-wrap gap-2">
        {actions.map((kind) => (
          <Button key={kind} variant="ghost" size="md" disabled={locked} onClick={() => ask(kind)}>
            {ACTION_COPY[kind].label}
          </Button>
        ))}
      </div>
      <ConfirmActionModal
        kind={confirming}
        teamTarget={user.team}
        reason={reason}
        onReason={setReason}
        pending={pending !== null}
        onConfirm={() => void confirm()}
        onCancel={() => setConfirming(null)}
      />
    </section>
  )
}
