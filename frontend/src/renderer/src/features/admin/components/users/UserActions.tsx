import { useState } from 'react'
import Button from '../../../../shared/ui/Button'
import SectionHeader from '../../../../shared/ui/SectionHeader'
import type { UserDetail, UserRow } from '../../api/admin'
import { useUserAction } from '../../hooks/useUserAction'
import { useUserEdit, type UserEditRunner } from '../../hooks/useUserEdit'
import {
  ACTION_COPY,
  noActionsReason,
  visibleActions,
  type UserActionKind
} from '../../lib/userActions'
import {
  EDIT_LABELS,
  identityInitialValue,
  isIdentityEdit,
  visibleEditActions,
  type EditOutcome,
  type IdentityEditKind,
  type UserEditKind
} from '../../lib/userModeration'
import { CleanProfileModal } from './CleanProfileModal'
import { ConfirmActionModal } from './ConfirmAction'
import { EditEmailModal } from './EditEmailModal'
import { EditIdentityModal } from './EditIdentityModal'

const noop = (): void => {}

function UserEditModals({
  user,
  editing,
  edit,
  onClose
}: {
  user: UserDetail
  editing: UserEditKind | null
  edit: UserEditRunner
  onClose: () => void
}): React.JSX.Element {
  const identityKind = isIdentityEdit(editing) ? editing : null
  const saveIdentity = (
    kind: IdentityEditKind,
    value: string,
    reason: string
  ): Promise<EditOutcome> =>
    kind === 'alterar-username'
      ? edit.changeUsername(value, reason)
      : edit.changeDisplayName(value, reason)
  return (
    <>
      <EditIdentityModal
        kind={identityKind}
        initialValue={identityKind ? identityInitialValue(identityKind, user) : ''}
        teamTarget={user.team}
        pending={edit.pending !== null}
        onSave={saveIdentity}
        onCancel={onClose}
      />
      <EditEmailModal
        open={editing === 'alterar-email'}
        currentEmail={user.email}
        pending={edit.pending !== null}
        onSave={edit.changeEmail}
        onCancel={onClose}
      />
      <CleanProfileModal
        open={editing === 'limpar-perfil'}
        profile={user.profile}
        teamTarget={user.team}
        pending={edit.pending !== null}
        onSave={edit.cleanProfile}
        onCancel={onClose}
      />
    </>
  )
}

/** Os botões de ação e edição na conta; cada um abre confirmação ou formulário dedicado. */
export function UserActions({
  user,
  myId,
  busy,
  onDone,
  onEditDone = noop
}: {
  user: UserDetail
  myId: string | null
  /** O detalhe está recarregando: os botões esperam o dado novo. */
  busy: boolean
  onDone: (kind: UserActionKind) => void
  onEditDone?: (patch: Partial<UserRow>) => void
}): React.JSX.Element {
  const [confirming, setConfirming] = useState<UserActionKind | null>(null)
  const [editing, setEditing] = useState<UserEditKind | null>(null)
  const [reason, setReason] = useState('')
  const { pending, run } = useUserAction(user.id, onDone)
  const edit = useUserEdit(user.id, user.email, onEditDone)
  const actions = visibleActions(user, myId)
  const editActions = visibleEditActions(user, myId)
  const blocked = editActions.length === 0 ? noActionsReason(user, myId) : null
  const locked = busy || pending !== null || edit.pending !== null
  const ask = (kind: UserActionKind): void => {
    if (locked) return
    setReason('')
    setConfirming(kind)
  }
  const openEdit = (kind: UserEditKind): void => {
    if (!locked) setEditing(kind)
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
        {editActions.map((kind) => (
          <Button
            key={kind}
            variant="ghost"
            size="md"
            disabled={locked}
            onClick={() => openEdit(kind)}
          >
            {EDIT_LABELS[kind]}
          </Button>
        ))}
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
      <UserEditModals user={user} editing={editing} edit={edit} onClose={() => setEditing(null)} />
    </section>
  )
}
