import { runUserAction } from '../../admin/api/admin'
import { ACTION_COPY } from '../../admin/lib/userActions'
import type { DirectFormProps } from './directForms'
import { ActionForm } from './fields'

/** Dar ou tirar o papel de moderador global (só o time). */
function ModeratorRoleForm({
  userId,
  moderator,
  busy,
  onCancel,
  run
}: DirectFormProps & { moderator: boolean }): React.JSX.Element {
  const kind = moderator ? 'tirar-moderador' : 'dar-moderador'
  const copy = ACTION_COPY[kind]
  return (
    <ActionForm
      title={copy.title}
      hint={copy.effect}
      submit={copy.confirm}
      danger={copy.danger}
      busy={busy}
      onCancel={onCancel}
      onSubmit={() => run(() => runUserAction(kind, userId), copy.done)}
    >
      {null}
    </ActionForm>
  )
}

export default ModeratorRoleForm
