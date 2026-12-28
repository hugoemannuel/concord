import { useState } from 'react'
import Button from '../../../../shared/ui/Button'
import Input from '../../../../shared/ui/Input'
import Modal from '../../../../shared/ui/Modal'
import { MAX_SERVER_NAME, validateRenameForm } from '../../lib/serverActions'
import { MAX_REASON } from '../../lib/userActions'
import { applyEditOutcome, type EditOutcome } from '../../lib/userModeration'

export interface RenameServerBodyProps {
  name: string
  reason: string
  error: string | null
  pending: boolean
  onName: (value: string) => void
  onReason: (value: string) => void
  onSubmit: () => void
  onCancel: () => void
}

/** Corpo do formulário para renomear um servidor. */
export function RenameServerBody({
  name,
  reason,
  error,
  pending,
  onName,
  onReason,
  onSubmit,
  onCancel
}: RenameServerBodyProps): React.JSX.Element {
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit()
      }}
    >
      <Input
        label="Novo nome do servidor"
        value={name}
        maxLength={MAX_SERVER_NAME}
        autoComplete="off"
        disabled={pending}
        onChange={(e) => onName(e.target.value)}
      />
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
        <Button type="submit" variant="primary" loading={pending}>
          Salvar nome
        </Button>
      </div>
    </form>
  )
}

function RenameServerForm({
  initialName,
  pending,
  onSave,
  onCancel
}: {
  initialName: string
  pending: boolean
  onSave: (name: string, reason: string) => Promise<EditOutcome>
  onCancel: () => void
}): React.JSX.Element {
  const [name, setName] = useState(initialName)
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)

  const submit = async (): Promise<void> => {
    const localError = validateRenameForm(name, reason)
    if (localError) return setError(localError)
    applyEditOutcome(await onSave(name, reason), setError, onCancel)
  }

  return (
    <RenameServerBody
      name={name}
      reason={reason}
      error={error}
      pending={pending}
      onName={(v) => {
        setName(v)
        setError(null)
      }}
      onReason={(r) => {
        setReason(r)
        setError(null)
      }}
      onSubmit={() => void submit()}
      onCancel={onCancel}
    />
  )
}

/** Modal para renomear o servidor pelo painel do time. */
export function RenameServerModal({
  open,
  initialName,
  pending,
  onSave,
  onCancel
}: {
  open: boolean
  initialName: string
  pending: boolean
  onSave: (name: string, reason: string) => Promise<EditOutcome>
  onCancel: () => void
}): React.JSX.Element {
  return (
    <Modal open={open} title="Renomear servidor" onClose={pending ? undefined : onCancel}>
      {open && (
        <RenameServerForm
          initialName={initialName}
          pending={pending}
          onSave={onSave}
          onCancel={onCancel}
        />
      )}
    </Modal>
  )
}
