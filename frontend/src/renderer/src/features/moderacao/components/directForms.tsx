import { useState } from 'react'
import { ACTION_COPY } from '../../admin/lib/userActions'
import { banUser, reactivateUser, suspendUser } from '../api/direct'
import { DIRECT_DEFAULT_MINUTES, DIRECT_DURATIONS } from '../lib/direct'
import { MAX_REASON } from '../lib/rules'
import { ActionForm, ChipsField, TextAreaField } from './fields'

export interface DirectFormProps {
  userId: string
  busy: boolean
  onCancel: () => void
  run: (action: () => Promise<unknown>, done: string) => void
}

function ReasonField({ value, onChange }: { value: string; onChange: (v: string) => void }): React.JSX.Element {
  return (
    <TextAreaField
      label="Motivo que a pessoa vai ler"
      value={value}
      max={MAX_REASON}
      placeholder="Conte o que ela fez de errado"
      onChange={onChange}
    />
  )
}

export function DirectSuspendForm({ userId, busy, onCancel, run }: DirectFormProps): React.JSX.Element {
  const [minutes, setMinutes] = useState(DIRECT_DEFAULT_MINUTES)
  const [reason, setReason] = useState('')
  return (
    <ActionForm
      title="Suspender a conta"
      hint="Ela sai de todos os aparelhos agora e não consegue entrar. Quando o prazo acaba, a conta volta sozinha."
      submit="Suspender"
      danger
      busy={busy}
      disabled={!reason.trim()}
      onCancel={onCancel}
      onSubmit={() => run(() => suspendUser(userId, minutes, reason), 'Conta suspensa.')}
    >
      <ChipsField legend="Por quanto tempo" options={DIRECT_DURATIONS} selected={[minutes]} onToggle={setMinutes} />
      <ReasonField value={reason} onChange={setReason} />
    </ActionForm>
  )
}

export function DirectBanForm({ userId, busy, onCancel, run }: DirectFormProps): React.JSX.Element {
  const [reason, setReason] = useState('')
  return (
    <ActionForm
      title="Banir da Salinha"
      hint="Sem data para voltar. Ela sai de todos os aparelhos e o perfil some para os outros. Os servidores que ela criou continuam como estão. Se o e-mail estiver confirmado, ela recebe o motivo por e-mail."
      submit="Banir conta"
      danger
      busy={busy}
      disabled={!reason.trim()}
      onCancel={onCancel}
      onSubmit={() => run(() => banUser(userId, reason), 'Conta banida.')}
    >
      <ReasonField value={reason} onChange={setReason} />
    </ActionForm>
  )
}

export function DirectReactivateForm({ userId, busy, onCancel, run }: DirectFormProps): React.JSX.Element {
  const copy = ACTION_COPY.reativar
  return (
    <ActionForm
      title={copy.title}
      hint={copy.effect}
      submit={copy.confirm}
      busy={busy}
      onCancel={onCancel}
      onSubmit={() => run(() => reactivateUser(userId), copy.done)}
    >
      {null}
    </ActionForm>
  )
}
