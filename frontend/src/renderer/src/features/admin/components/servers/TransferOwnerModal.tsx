import { useState } from 'react'
import Avatar from '../../../../shared/ui/Avatar'
import Button from '../../../../shared/ui/Button'
import Input from '../../../../shared/ui/Input'
import Modal from '../../../../shared/ui/Modal'
import type { ServerMember } from '../../api/admin'
import { personName } from '../../lib/accounts'
import { validateTransferForm } from '../../lib/serverActions'
import { MAX_REASON } from '../../lib/userActions'
import { applyEditOutcome, type EditOutcome } from '../../lib/userModeration'

function CandidateRow({
  member,
  selected,
  disabled,
  onSelect
}: {
  member: ServerMember
  selected: boolean
  disabled: boolean
  onSelect: (id: string) => void
}): React.JSX.Element {
  const rowTone = disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer hover:bg-fg/5'
  return (
    <label className={`flex min-h-11 items-center gap-3 rounded-md px-2 py-2 ${rowTone}`}>
      <input
        type="radio"
        name="novo-dono"
        value={member.id}
        checked={selected}
        disabled={disabled}
        onChange={() => onSelect(member.id)}
        className="focus-ring size-4 shrink-0 cursor-pointer accent-brand disabled:cursor-not-allowed"
      />
      <Avatar name={personName(member)} avatarUrl={member.avatar_url} size={28} animate="never" />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-ds-sm font-medium text-strong">{personName(member)}</span>
        <span className="truncate text-ds-xs text-muted">@{member.username}</span>
      </span>
    </label>
  )
}

export interface TransferOwnerBodyProps {
  candidates: ServerMember[]
  selectedId: string
  reason: string
  error: string | null
  pending: boolean
  onSelect: (id: string) => void
  onReason: (reason: string) => void
  onSubmit: () => void
  onCancel: () => void
}

/** Corpo do modal de transferência de posse para outro membro humano. */
export function TransferOwnerBody({
  candidates,
  selectedId,
  reason,
  error,
  pending,
  onSelect,
  onReason,
  onSubmit,
  onCancel
}: TransferOwnerBodyProps): React.JSX.Element {
  const empty = candidates.length === 0
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit()
      }}
    >
      <p className="text-ds-sm text-normal">
        O membro escolhido passa a ser o dono do servidor na hora.
      </p>
      {empty ? (
        <p className="text-ds-sm text-muted">
          Não há outro membro humano disponível para receber a posse.
        </p>
      ) : (
        <fieldset className="flex min-w-0 flex-col gap-1" disabled={pending}>
          <legend className="mb-1 text-ds-xs font-semibold text-secondary">Novo dono</legend>
          <div className="flex max-h-56 flex-col gap-1 overflow-y-auto rounded-lg border border-subtle p-1">
            {candidates.map((m) => (
              <CandidateRow
                key={m.id}
                member={m}
                selected={selectedId === m.id}
                disabled={pending}
                onSelect={onSelect}
              />
            ))}
          </div>
        </fieldset>
      )}
      <Input
        label="Motivo (opcional)"
        value={reason}
        maxLength={MAX_REASON}
        disabled={pending || empty}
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
        <Button
          type="submit"
          variant="danger"
          loading={pending}
          disabled={empty || !selectedId}
        >
          Transferir posse
        </Button>
      </div>
    </form>
  )
}

function TransferOwnerForm({
  candidates,
  pending,
  onTransfer,
  onCancel
}: {
  candidates: ServerMember[]
  pending: boolean
  onTransfer: (newOwnerId: string, reason: string) => Promise<EditOutcome>
  onCancel: () => void
}): React.JSX.Element {
  const [selectedId, setSelectedId] = useState('')
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)

  const submit = async (): Promise<void> => {
    const localError = validateTransferForm(selectedId, reason)
    if (localError) return setError(localError)
    applyEditOutcome(await onTransfer(selectedId, reason), setError, onCancel)
  }

  return (
    <TransferOwnerBody
      candidates={candidates}
      selectedId={selectedId}
      reason={reason}
      error={error}
      pending={pending}
      onSelect={(id) => {
        setSelectedId(id)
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

/** Modal para transferir a posse do servidor para outro membro humano. */
export function TransferOwnerModal({
  open,
  candidates,
  pending,
  onTransfer,
  onCancel
}: {
  open: boolean
  candidates: ServerMember[]
  pending: boolean
  onTransfer: (newOwnerId: string, reason: string) => Promise<EditOutcome>
  onCancel: () => void
}): React.JSX.Element {
  return (
    <Modal open={open} title="Transferir posse do servidor" onClose={pending ? undefined : onCancel}>
      {open && (
        <TransferOwnerForm
          candidates={candidates}
          pending={pending}
          onTransfer={onTransfer}
          onCancel={onCancel}
        />
      )}
    </Modal>
  )
}
