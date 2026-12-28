import Avatar from '../../../shared/ui/Avatar'
import Modal from '../../../shared/ui/Modal'
import { useNotifyUserForm } from '../hooks/useNotifyUserForm'
import { useNotifyUserModalStore, type NotifyUserTarget } from '../store/notifyUserModalStore'
import AvisoForm from './AvisoForm'

export function NotifyUserModalBody({
  target,
  onClose
}: {
  target: NotifyUserTarget
  onClose: () => void
}): React.JSX.Element {
  const form = useNotifyUserForm(target, onClose)

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3 rounded-lg border border-subtle bg-surface p-3">
        <Avatar userId={target.userId} name={target.name} avatarUrl={target.avatarUrl} size={36} />
        <div className="min-w-0">
          <p className="truncate text-ds-sm font-semibold text-strong">{target.name}</p>
          {target.username && <p className="truncate text-ds-xs text-muted">@{target.username}</p>}
        </div>
      </div>
      <AvisoForm
        draft={form.draft}
        onChange={form.change}
        titleLabel="Assunto"
        textLabel="Corpo"
        image={form.image}
        onPickImage={form.pickImage}
        problem={form.problem}
        sending={form.sending}
        submitLabel="Enviar aviso"
        onCancel={onClose}
        onSubmit={() => void form.submit()}
      />
    </div>
  )
}

/** Modal acionado pelo botão direito ("Notificar") para enviar um aviso direto a um usuário. */
function NotifyUserModal(): React.JSX.Element {
  const target = useNotifyUserModalStore((s) => s.target)
  const close = useNotifyUserModalStore((s) => s.close)

  return (
    <Modal
      open={Boolean(target)}
      title={target ? `Notificar ${target.name}` : undefined}
      onClose={close}
    >
      {target ? <NotifyUserModalBody key={target.userId} target={target} onClose={close} /> : null}
    </Modal>
  )
}

export default NotifyUserModal
