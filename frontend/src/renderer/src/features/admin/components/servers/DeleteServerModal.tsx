import { useState } from 'react'
import Button from '../../../../shared/ui/Button'
import Input from '../../../../shared/ui/Input'
import Modal from '../../../../shared/ui/Modal'
import { validateDeleteServerForm } from '../../lib/serverActions'
import { MAX_REASON } from '../../lib/userActions'
import { applyEditOutcome, type EditOutcome } from '../../lib/userModeration'

export interface DeleteServerBodyProps {
  serverName: string
  confirmation: string
  reason: string
  error: string | null
  pending: boolean
  onConfirmation: (value: string) => void
  onReason: (value: string) => void
  onSubmit: () => void
  onCancel: () => void
}

/** Corpo do modal de exclusão permanente exigindo digitar o nome exato do servidor. */
export function DeleteServerBody({
  serverName,
  confirmation,
  reason,
  error,
  pending,
  onConfirmation,
  onReason,
  onSubmit,
  onCancel
}: DeleteServerBodyProps): React.JSX.Element {
  const matches = confirmation.trim() === serverName.trim()
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit()
      }}
    >
      <p className="text-ds-sm text-normal">
        Esta ação não tem volta. Canais, mensagens, cargos e arquivos do servidor serão apagados de
        vez.
      </p>
      <p className="break-words text-ds-xs text-muted">
        Servidor: <strong className="font-semibold text-strong">{serverName}</strong>
      </p>
      <Input
        label="Digite o nome do servidor para confirmar"
        value={confirmation}
        autoComplete="off"
        disabled={pending}
        onChange={(e) => onConfirmation(e.target.value)}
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
        <Button type="submit" variant="danger" loading={pending} disabled={!matches}>
          Apagar de vez
        </Button>
      </div>
    </form>
  )
}

function DeleteServerForm({
  serverName,
  pending,
  onDelete,
  onCancel
}: {
  serverName: string
  pending: boolean
  onDelete: (confirmation: string, reason: string) => Promise<EditOutcome>
  onCancel: () => void
}): React.JSX.Element {
  const [confirmation, setConfirmation] = useState('')
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)

  const submit = async (): Promise<void> => {
    const localError = validateDeleteServerForm(confirmation, serverName, reason)
    if (localError) return setError(localError)
    applyEditOutcome(await onDelete(confirmation, reason), setError, onCancel)
  }

  return (
    <DeleteServerBody
      serverName={serverName}
      confirmation={confirmation}
      reason={reason}
      error={error}
      pending={pending}
      onConfirmation={(v) => {
        setConfirmation(v)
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

/** Modal de exclusão definitiva de um servidor. */
export function DeleteServerModal({
  open,
  serverName,
  pending,
  onDelete,
  onCancel
}: {
  open: boolean
  serverName: string
  pending: boolean
  onDelete: (confirmation: string, reason: string) => Promise<EditOutcome>
  onCancel: () => void
}): React.JSX.Element {
  return (
    <Modal
      open={open}
      title="Apagar servidor permanentemente?"
      onClose={pending ? undefined : onCancel}
    >
      {open && (
        <DeleteServerForm
          serverName={serverName}
          pending={pending}
          onDelete={onDelete}
          onCancel={onCancel}
        />
      )}
    </Modal>
  )
}
