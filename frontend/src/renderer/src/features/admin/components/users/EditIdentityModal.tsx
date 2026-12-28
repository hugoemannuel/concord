import { useState } from 'react'
import Button from '../../../../shared/ui/Button'
import Input from '../../../../shared/ui/Input'
import Modal from '../../../../shared/ui/Modal'
import { MAX_REASON } from '../../lib/userActions'
import {
  applyEditOutcome,
  MAX_DISPLAY_NAME,
  MAX_USERNAME,
  validateIdentityForm,
  type EditOutcome,
  type IdentityEditKind
} from '../../lib/userModeration'

interface IdentityCopy {
  title: string
  description: string
  fieldLabel: string
  submitLabel: string
  maxLength: number
}

const IDENTITY_COPY: Record<IdentityEditKind, IdentityCopy> = {
  'alterar-username': {
    title: 'Alterar nome de usuário',
    description: 'A troca vale na hora e não conta no prazo de 7 dias da conta.',
    fieldLabel: 'Novo nome de usuário',
    submitLabel: 'Salvar @',
    maxLength: MAX_USERNAME
  },
  'alterar-nome': {
    title: 'Alterar nome de exibição',
    description: 'O novo nome aparece na hora no chat, nos servidores e no cartão de perfil.',
    fieldLabel: 'Novo nome de exibição',
    submitLabel: 'Salvar nome',
    maxLength: MAX_DISPLAY_NAME
  }
}

export interface EditIdentityBodyProps {
  kind: IdentityEditKind
  value: string
  reason: string
  error: string | null
  teamTarget: boolean
  pending: boolean
  onValue: (value: string) => void
  onReason: (reason: string) => void
  onSubmit: () => void
  onCancel: () => void
}

/** Corpo do formulário de edição de @username ou nome de exibição. */
export function EditIdentityBody({
  kind,
  value,
  reason,
  error,
  teamTarget,
  pending,
  onValue,
  onReason,
  onSubmit,
  onCancel
}: EditIdentityBodyProps): React.JSX.Element {
  const copy = IDENTITY_COPY[kind]
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit()
      }}
    >
      <p className="text-ds-sm text-normal">{copy.description}</p>
      {teamTarget && <p className="text-ds-sm font-medium text-warning">Esta conta é do time.</p>}
      <Input
        label={copy.fieldLabel}
        value={value}
        maxLength={copy.maxLength}
        autoComplete="off"
        disabled={pending}
        onChange={(e) => onValue(e.target.value)}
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
          {copy.submitLabel}
        </Button>
      </div>
    </form>
  )
}

function EditIdentityForm({
  kind,
  initialValue,
  teamTarget,
  pending,
  onSave,
  onCancel
}: {
  kind: IdentityEditKind
  initialValue: string
  teamTarget: boolean
  pending: boolean
  onSave: (kind: IdentityEditKind, value: string, reason: string) => Promise<EditOutcome>
  onCancel: () => void
}): React.JSX.Element {
  const [value, setValue] = useState(initialValue)
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)

  const submit = async (): Promise<void> => {
    const localError = validateIdentityForm(kind, value, reason)
    if (localError) return setError(localError)
    applyEditOutcome(await onSave(kind, value, reason), setError, onCancel)
  }

  return (
    <EditIdentityBody
      kind={kind}
      value={value}
      reason={reason}
      error={error}
      teamTarget={teamTarget}
      pending={pending}
      onValue={(v) => {
        setValue(v)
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

/** Modal para alterar @username ou nome de exibição (null = fechado). */
export function EditIdentityModal({
  kind,
  initialValue,
  teamTarget,
  pending,
  onSave,
  onCancel
}: {
  kind: IdentityEditKind | null
  initialValue: string
  teamTarget: boolean
  pending: boolean
  onSave: (kind: IdentityEditKind, value: string, reason: string) => Promise<EditOutcome>
  onCancel: () => void
}): React.JSX.Element {
  return (
    <Modal
      open={kind !== null}
      title={kind ? IDENTITY_COPY[kind].title : undefined}
      onClose={pending ? undefined : onCancel}
    >
      {kind && (
        <EditIdentityForm
          key={kind}
          kind={kind}
          initialValue={initialValue}
          teamTarget={teamTarget}
          pending={pending}
          onSave={onSave}
          onCancel={onCancel}
        />
      )}
    </Modal>
  )
}
