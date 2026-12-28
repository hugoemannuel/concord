import { useState } from 'react'
import Button from '../../../../shared/ui/Button'
import Input from '../../../../shared/ui/Input'
import Modal from '../../../../shared/ui/Modal'
import { MAX_REASON } from '../../lib/userActions'
import { applyEditOutcome, validateEmailForm, type EditOutcome } from '../../lib/userModeration'

export interface EditEmailBodyProps {
  email: string
  placeholder: string
  verified: boolean
  revokeSessions: boolean
  reason: string
  error: string | null
  pending: boolean
  onEmail: (email: string) => void
  onVerified: (checked: boolean) => void
  onRevokeSessions: (checked: boolean) => void
  onReason: (reason: string) => void
  onSubmit: () => void
  onCancel: () => void
}

/** Corpo do formulário de troca de e-mail da conta. */
export function EditEmailBody({
  email,
  placeholder,
  verified,
  revokeSessions,
  reason,
  error,
  pending,
  onEmail,
  onVerified,
  onRevokeSessions,
  onReason,
  onSubmit,
  onCancel
}: EditEmailBodyProps): React.JSX.Element {
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit()
      }}
    >
      <p className="text-ds-sm text-normal">
        Se não marcar como verificado, a conta recebe um link de confirmação no novo endereço.
      </p>
      <Input
        type="email"
        label="Novo e-mail"
        value={email}
        placeholder={placeholder}
        autoComplete="off"
        disabled={pending}
        onChange={(e) => onEmail(e.target.value)}
      />
      <div className="flex flex-col gap-1">
        <label className="flex min-h-10 cursor-pointer items-center gap-3 rounded-md px-2 py-1.5 text-ds-sm text-normal hover:bg-fg/5">
          <input
            type="checkbox"
            checked={verified}
            disabled={pending}
            onChange={(e) => onVerified(e.target.checked)}
            className="focus-ring size-5 shrink-0 cursor-pointer accent-brand"
          />
          <span className="min-w-0 break-words">Marcar e-mail como verificado</span>
        </label>
        <label className="flex min-h-10 cursor-pointer items-center gap-3 rounded-md px-2 py-1.5 text-ds-sm text-normal hover:bg-fg/5">
          <input
            type="checkbox"
            checked={revokeSessions}
            disabled={pending}
            onChange={(e) => onRevokeSessions(e.target.checked)}
            className="focus-ring size-5 shrink-0 cursor-pointer accent-brand"
          />
          <span className="min-w-0 break-words">Encerrar todas as sessões da conta</span>
        </label>
      </div>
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
          Salvar e-mail
        </Button>
      </div>
    </form>
  )
}

function EditEmailForm({
  currentEmail,
  pending,
  onSave,
  onCancel
}: {
  currentEmail: string
  pending: boolean
  onSave: (
    email: string,
    verified: boolean,
    revokeSessions: boolean,
    reason: string
  ) => Promise<EditOutcome>
  onCancel: () => void
}): React.JSX.Element {
  const [email, setEmail] = useState('')
  const [verified, setVerified] = useState(true)
  const [revokeSessions, setRevokeSessions] = useState(false)
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)

  const submit = async (): Promise<void> => {
    const localError = validateEmailForm(email, reason)
    if (localError) return setError(localError)
    applyEditOutcome(await onSave(email, verified, revokeSessions, reason), setError, onCancel)
  }

  return (
    <EditEmailBody
      email={email}
      placeholder={currentEmail}
      verified={verified}
      revokeSessions={revokeSessions}
      reason={reason}
      error={error}
      pending={pending}
      onEmail={(v) => {
        setEmail(v)
        setError(null)
      }}
      onVerified={setVerified}
      onRevokeSessions={setRevokeSessions}
      onReason={(r) => {
        setReason(r)
        setError(null)
      }}
      onSubmit={() => void submit()}
      onCancel={onCancel}
    />
  )
}

/** Modal para alterar o e-mail de uma conta pelo painel. */
export function EditEmailModal({
  open,
  currentEmail,
  pending,
  onSave,
  onCancel
}: {
  open: boolean
  currentEmail: string
  pending: boolean
  onSave: (
    email: string,
    verified: boolean,
    revokeSessions: boolean,
    reason: string
  ) => Promise<EditOutcome>
  onCancel: () => void
}): React.JSX.Element {
  return (
    <Modal open={open} title="Alterar e-mail da conta" onClose={pending ? undefined : onCancel}>
      {open && (
        <EditEmailForm
          currentEmail={currentEmail}
          pending={pending}
          onSave={onSave}
          onCancel={onCancel}
        />
      )}
    </Modal>
  )
}
