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
  onDone
}: {
  user: UserDetail
  myId: string | null
  onDone: () => void
}): React.JSX.Element {
  const [confirming, setConfirming] = useState<UserActionKind | null>(null)
  const [reason, setReason] = useState('')
  const { pending, run } = useUserAction(user.id, onDone)
  const actions = visibleActions(user, myId)
  const blocked = noActionsReason(user, myId)
  const ask = (kind: UserActionKind): void => {
    setReason('')
    setConfirming(kind)
  }
  const confirm = async (): Promise<void> => {
    if (confirming && (await run(confirming, reason))) setConfirming(null)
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
          <Button key={kind} variant="ghost" size="md" onClick={() => ask(kind)}>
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
