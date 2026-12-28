import { useState } from 'react'
import Button from '../../../../shared/ui/Button'
import Input from '../../../../shared/ui/Input'
import Modal from '../../../../shared/ui/Modal'
import { validateRevokeInvitesForm } from '../../lib/serverActions'
import { MAX_REASON } from '../../lib/userActions'
import { applyEditOutcome, type EditOutcome } from '../../lib/userModeration'

export interface RevokeInvitesBodyProps {
  reason: string
  error: string | null
  pending: boolean
  onReason: (value: string) => void
  onSubmit: () => void
  onCancel: () => void
}

/** Corpo do modal de revogação de todos os links e convites pendentes. */
export function RevokeInvitesBody({
  reason,
  error,
  pending,
  onReason,
  onSubmit,
  onCancel
}: RevokeInvitesBodyProps): React.JSX.Element {
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit()
      }}
    >
      <p className="text-ds-sm text-normal">
        O link atual, os links com validade, o link próprio e os convites pendentes deixam de valer
        na hora.
      </p>
      <Input
        label="Motivo (opcional)"
        value={reason}
        maxLength={MAX_REASON}
        disabled={pending}
        onChange={(e) => onReason(e.target.value)}
      />
      {error && (
        <p role="alert" className="break-words text-ds-sm text-danger">
          {error}
        </p>
      )}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="ghost" onClick={onCancel} disabled={pending}>
          Cancelar
        </Button>
        <Button type="submit" variant="danger" loading={pending}>
          Revogar convites
        </Button>
      </div>
    </form>
  )
}

function RevokeInvitesForm({
  pending,
  onRevoke,
  onCancel
}: {
  pending: boolean
  onRevoke: (reason: string) => Promise<EditOutcome>
  onCancel: () => void
}): React.JSX.Element {
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)

  const submit = async (): Promise<void> => {
    const localError = validateRevokeInvitesForm(reason)
    if (localError) return setError(localError)
    applyEditOutcome(await onRevoke(reason), setError, onCancel)
  }

  return (
    <RevokeInvitesBody
      reason={reason}
      error={error}
      pending={pending}
      onReason={(r) => {
        setReason(r)
        setError(null)
      }}
      onSubmit={() => void submit()}
      onCancel={onCancel}
    />
  )
}

/** Modal de confirmação para revogar todos os convites do servidor. */
export function RevokeInvitesModal({
  open,
  pending,
  onRevoke,
  onCancel
}: {
  open: boolean
  pending: boolean
  onRevoke: (reason: string) => Promise<EditOutcome>
  onCancel: () => void
}): React.JSX.Element {
  return (
    <Modal open={open} title="Revogar todos os convites?" onClose={pending ? undefined : onCancel}>
      {open && <RevokeInvitesForm pending={pending} onRevoke={onRevoke} onCancel={onCancel} />}
    </Modal>
  )
}
