import { useState } from 'react'
import { showToast } from '../../../shared/store/toastStore'
import Button from '../../../shared/ui/Button'
import Modal from '../../../shared/ui/Modal'
import Spinner from '../../../shared/ui/Spinner'
import { BanIcon, ClockIcon, UndoIcon } from '../../../shared/ui/icons'
import type { DirectStatus } from '../api/direct'
import { useDirectStatus } from '../hooks/useDirectStatus'
import { blockedText, punishedText } from '../lib/direct'
import { moderacaoError } from '../lib/errors'
import { useModerateUserStore, type ModerateUserTarget } from '../store/moderateUserStore'
import { useModerationAccessStore } from '../store/moderationAccessStore'
import { DirectBanForm, DirectReactivateForm, DirectSuspendForm, type DirectFormProps } from './directForms'
import ModeratorRoleForm from './ModeratorRoleForm'

type FormId = 'suspend' | 'ban' | 'reactivate' | 'role'

/** A situação da conta e os botões que valem para ela. */
export function ModerateActions({
  status,
  canGrant,
  onOpen
}: {
  status: DirectStatus
  canGrant: boolean
  onOpen: (form: FormId) => void
}): React.JSX.Element {
  const blocked = blockedText(status)
  const punished = punishedText(status)
  return (
    <div className="flex flex-col gap-3">
      {punished && <p className="text-ds-sm font-medium text-warning">{punished}</p>}
      {punished && status.punishment?.reason && (
        <p className="break-words text-ds-sm text-muted">Motivo: {status.punishment.reason}</p>
      )}
      {blocked ? (
        <p className="text-ds-sm text-muted">{blocked}</p>
      ) : (
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          {punished && (
            <Button variant="contrast" icon={UndoIcon} onClick={() => onOpen('reactivate')}>
              Reativar conta
            </Button>
          )}
          <Button variant="ghost" icon={ClockIcon} onClick={() => onOpen('suspend')}>
            {punished ? 'Trocar por suspensão' : 'Suspender por um tempo'}
          </Button>
          {status.punishment?.kind !== 'banimento' && (
            <Button variant="ghost" icon={BanIcon} onClick={() => onOpen('ban')}>
              Banir da Salinha
            </Button>
          )}
        </div>
      )}
      {canGrant && !blocked && (
        <Button variant="ghost" className="self-start" onClick={() => onOpen('role')}>
          {status.moderator ? 'Tirar moderador global' : 'Tornar moderador global'}
        </Button>
      )}
    </div>
  )
}

export function ModerateForm({
  form,
  moderator,
  ...props
}: DirectFormProps & { form: FormId; moderator: boolean }): React.JSX.Element {
  switch (form) {
    case 'suspend':
      return <DirectSuspendForm {...props} />
    case 'ban':
      return <DirectBanForm {...props} />
    case 'reactivate':
      return <DirectReactivateForm {...props} />
    case 'role':
      return <ModeratorRoleForm {...props} moderator={moderator} />
  }
}

function ModerateUserContent({
  target,
  busy,
  setBusy,
  close
}: {
  target: ModerateUserTarget
  busy: boolean
  setBusy: (busy: boolean) => void
  close: () => void
}): React.JSX.Element {
  const { status, failed } = useDirectStatus(target.userId)
  const canGrant = useModerationAccessStore((s) => s.canGrant)
  const [form, setForm] = useState<FormId | null>(null)

  const run: DirectFormProps['run'] = (action, done) => {
    setBusy(true)
    action()
      .then(() => {
        showToast.success(done)
        close()
      })
      .catch((err: unknown) => showToast.error(moderacaoError(err)))
      .finally(() => setBusy(false))
  }

  if (failed) return <p className="text-ds-sm text-danger">Não foi possível carregar a conta. Feche e tente de novo.</p>
  if (!status) return <Spinner />
  if (!form) return <ModerateActions status={status} canGrant={canGrant} onOpen={setForm} />
  return (
    <ModerateForm
      form={form}
      moderator={status.moderator}
      userId={target.userId}
      busy={busy}
      onCancel={() => setForm(null)}
      run={run}
    />
  )
}

/** "Moderar Fulano": suspender, banir e reativar direto do perfil (ADR 0160). */
function ModerateUserModal(): React.JSX.Element {
  const target = useModerateUserStore((s) => s.target)
  const close = useModerateUserStore((s) => s.close)
  // Enviando, a janela não fecha: senão daria para abrir outra ação junto.
  const [busy, setBusy] = useState(false)
  return (
    <Modal open={target !== null} title={target ? `Moderar ${target.name}` : undefined} onClose={busy ? undefined : close}>
      {target && (
        <ModerateUserContent key={target.userId} target={target} busy={busy} setBusy={setBusy} close={close} />
      )}
    </Modal>
  )
}

export default ModerateUserModal
