import { useState } from 'react'
import Button from '../../../../shared/ui/Button'
import Input from '../../../../shared/ui/Input'
import Modal from '../../../../shared/ui/Modal'
import { validateSuspendReason } from '../../lib/serverActions'
import { MAX_REASON } from '../../lib/userActions'
import { applyEditOutcome, type EditOutcome } from '../../lib/userModeration'

export type SuspendModalMode = 'suspender' | 'reativar'

export interface SuspendServerBodyProps {
  mode: SuspendModalMode
  reason: string
  error: string | null
  pending: boolean
  onReason: (reason: string) => void
  onSubmit: () => void
  onCancel: () => void
}

/** Corpo do modal de suspensão (motivo obrigatório) ou reativação de servidor. */
export function SuspendServerBody({
  mode,
  reason,
  error,
  pending,
  onReason,
  onSubmit,
  onCancel
}: SuspendServerBodyProps): React.JSX.Element {
  const suspending = mode === 'suspender'
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit()
      }}
    >
      <p className="text-ds-sm text-normal">
        {suspending
          ? 'Os membros deixam de acessar canais, chat e chamadas na hora, e veem o motivo abaixo ao abrir o servidor. Você pode reativar depois.'
          : 'Os membros voltam a acessar canais, mensagens e chamadas normalmente.'}
      </p>
      {suspending && (
        <Input
          label="Motivo (visível para os membros)"
          value={reason}
          maxLength={MAX_REASON}
          disabled={pending}
          onChange={(e) => onReason(e.target.value)}
        />
      )}
      {error && (
        <p role="alert" className="break-words text-ds-sm text-danger">
          {error}
        </p>
      )}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="ghost" onClick={onCancel} disabled={pending}>
          Cancelar
        </Button>
        <Button type="submit" variant={suspending ? 'danger' : 'primary'} loading={pending}>
          {suspending ? 'Suspender servidor' : 'Reativar servidor'}
        </Button>
      </div>
    </form>
  )
}

function SuspendServerForm({
  mode,
  pending,
  onSuspend,
  onReactivate,
  onCancel
}: {
  mode: SuspendModalMode
  pending: boolean
  onSuspend: (reason: string) => Promise<EditOutcome>
  onReactivate: () => Promise<EditOutcome>
  onCancel: () => void
}): React.JSX.Element {
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)

  const submit = async (): Promise<void> => {
    if (mode === 'suspender') {
      const localError = validateSuspendReason(reason)
      if (localError) return setError(localError)
      applyEditOutcome(await onSuspend(reason), setError, onCancel)
      return
    }
    applyEditOutcome(await onReactivate(), setError, onCancel)
  }

  return (
    <SuspendServerBody
      mode={mode}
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

/** Modal de suspender ou reativar um servidor (null = fechado). */
export function SuspendServerModal({
  mode,
  pending,
  onSuspend,
  onReactivate,
  onCancel
}: {
  mode: SuspendModalMode | null
  pending: boolean
  onSuspend: (reason: string) => Promise<EditOutcome>
  onReactivate: () => Promise<EditOutcome>
  onCancel: () => void
}): React.JSX.Element {
  const title = mode === 'suspender' ? 'Suspender servidor?' : 'Reativar servidor?'
  return (
    <Modal open={mode !== null} title={mode ? title : undefined} onClose={pending ? undefined : onCancel}>
      {mode && (
        <SuspendServerForm
          key={mode}
          mode={mode}
          pending={pending}
          onSuspend={onSuspend}
          onReactivate={onReactivate}
          onCancel={onCancel}
        />
      )}
    </Modal>
  )
}
