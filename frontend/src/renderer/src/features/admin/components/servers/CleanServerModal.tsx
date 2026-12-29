import { useState } from 'react'
import Button from '../../../../shared/ui/Button'
import Input from '../../../../shared/ui/Input'
import Modal from '../../../../shared/ui/Modal'
import type { ServerCleanItem, ServerProfileSummary } from '../../api/admin'
import {
  allServerProfileEmpty,
  serverCleanOptions,
  toggleServerCleanItem,
  validateCleanServerForm,
  type ServerCleanOption
} from '../../lib/serverActions'
import { MAX_REASON } from '../../lib/userActions'
import { applyEditOutcome, type EditOutcome } from '../../lib/userModeration'

function ServerCleanRow({
  option,
  checked,
  disabled,
  onToggle
}: {
  option: ServerCleanOption
  checked: boolean
  disabled: boolean
  onToggle: (item: ServerCleanItem) => void
}): React.JSX.Element {
  const locked = disabled || option.empty
  const rowTone = locked ? 'cursor-not-allowed opacity-60' : 'cursor-pointer hover:bg-fg/5'
  return (
    <label className={`flex min-h-11 items-start gap-3 rounded-md px-2 py-2 ${rowTone}`}>
      <input
        type="checkbox"
        checked={checked}
        disabled={locked}
        onChange={() => onToggle(option.item)}
        className="focus-ring mt-0.5 size-5 shrink-0 cursor-pointer accent-brand disabled:cursor-not-allowed"
      />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-ds-sm text-normal">{option.label}</span>
        {option.empty && <span className="text-ds-xs text-muted">Já está vazio</span>}
        {option.preview && (
          <span className="break-words text-ds-xs text-muted">{option.preview}</span>
        )}
      </span>
    </label>
  )
}

export interface CleanServerBodyProps {
  options: ServerCleanOption[]
  allEmpty: boolean
  selected: ServerCleanItem[]
  reason: string
  error: string | null
  pending: boolean
  onToggle: (item: ServerCleanItem) => void
  onReason: (reason: string) => void
  onSubmit: () => void
  onCancel: () => void
}

/** Corpo do formulário de limpeza seletiva do visual e cartão do servidor. */
export function CleanServerBody({
  options,
  allEmpty,
  selected,
  reason,
  error,
  pending,
  onToggle,
  onReason,
  onSubmit,
  onCancel
}: CleanServerBodyProps): React.JSX.Element {
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit()
      }}
    >
      <p className="text-ds-sm text-normal">
        Escolha o que remover do visual e do cartão deste servidor.
      </p>
      {allEmpty && <p className="text-ds-sm text-muted">Nenhum item preenchido para limpar.</p>}
      <fieldset className="flex min-w-0 flex-col gap-1" disabled={pending}>
        <legend className="sr-only">Itens do servidor</legend>
        {options.map((opt) => (
          <ServerCleanRow
            key={opt.item}
            option={opt}
            checked={selected.includes(opt.item)}
            disabled={pending}
            onToggle={onToggle}
          />
        ))}
      </fieldset>
      <Input
        label="Motivo (opcional)"
        value={reason}
        maxLength={MAX_REASON}
        disabled={pending || allEmpty}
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
          disabled={allEmpty || selected.length === 0}
        >
          Limpar selecionados
        </Button>
      </div>
    </form>
  )
}

function CleanServerForm({
  profile,
  pending,
  onSave,
  onCancel
}: {
  profile?: ServerProfileSummary
  pending: boolean
  onSave: (items: ServerCleanItem[], reason: string) => Promise<EditOutcome>
  onCancel: () => void
}): React.JSX.Element {
  const [selected, setSelected] = useState<ServerCleanItem[]>([])
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)
  const options = serverCleanOptions(profile)
  const allEmpty = allServerProfileEmpty(profile)

  const submit = async (): Promise<void> => {
    const localError = validateCleanServerForm(selected, reason)
    if (localError) return setError(localError)
    applyEditOutcome(await onSave(selected, reason), setError, onCancel)
  }

  return (
    <CleanServerBody
      options={options}
      allEmpty={allEmpty}
      selected={selected}
      reason={reason}
      error={error}
      pending={pending}
      onToggle={(item) => {
        setSelected((cur) => toggleServerCleanItem(cur, item))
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

/** Modal para limpar ícone, descrição, banner, faixa ou tag do servidor. */
export function CleanServerModal({
  open,
  profile,
  pending,
  onSave,
  onCancel
}: {
  open: boolean
  profile?: ServerProfileSummary
  pending: boolean
  onSave: (items: ServerCleanItem[], reason: string) => Promise<EditOutcome>
  onCancel: () => void
}): React.JSX.Element {
  return (
    <Modal open={open} title="Limpar itens do servidor" onClose={pending ? undefined : onCancel}>
      {open && (
        <CleanServerForm
          profile={profile}
          pending={pending}
          onSave={onSave}
          onCancel={onCancel}
        />
      )}
    </Modal>
  )
}
